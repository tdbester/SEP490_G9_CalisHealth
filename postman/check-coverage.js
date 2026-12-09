/**
 * Checks that every REST endpoint of the backend is covered by the catalogue.
 *
 * The endpoint list is extracted from the Spring Boot controllers, so the
 * coverage is verified against the running code and not against a hand-written
 * list. Run this script after every backend change that adds or removes an
 * endpoint:
 *
 *   node postman/check-coverage.js
 *
 * The script exits with code 1 when an endpoint is missing from the catalogue.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CONTROLLERS = path.join(ROOT, 'server/src/main/java/com/calishealth/controllers');
const CATALOG_DIRS = [path.join(__dirname, 'catalog')];

/** Walk a directory and collect the ".java" files. */
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (entry.name.endsWith('.java')) out.push(p);
  }
  return out;
}

/**
 * Read the value of an attribute that may hold several paths.
 *
 * The braces have to be matched by hand because a path template holds them
 * itself ("/{id}"), which a regular expression with a negated character class
 * cannot express.
 */
function readPathAttribute(text, attribute) {
  const at = text.indexOf(attribute);
  if (at === -1) return null;

  const after = text.slice(at + attribute.length);
  const eq = after.indexOf('=');
  if (eq === -1) return null;

  const value = after.slice(eq + 1).trim();
  if (!value.startsWith('{')) {
    const m = value.match(/^["']([^"']*)["']/);
    return m ? [m[1]] : [];
  }

  // Scan for the closing brace of the array.
  let depth = 0;
  let end = -1;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '{') depth++;
    else if (value[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return [];
  return [...value.slice(0, end).matchAll(/["']([^"']*)["']/g)].map((m) => m[1]);
}

/**
 * Extract the endpoints of the controllers.
 *
 * The parser joins the multi-line annotations and understands both the
 * shorthand mappings (@GetMapping) and the explicit ones (@RequestMapping with
 * a "method" attribute).
 */
function readEndpoints() {
  const endpoints = [];
  for (const file of walk(CONTROLLERS)) {
    const src = fs.readFileSync(file, 'utf8');
    const lines = src.split(/\r?\n/);

    // The base paths of the controller (there may be several aliases).
    const bases = [];
    const classMapping = src.match(/@RequestMapping\(\s*(\{[^}]*\}|"[^"]*")\s*\)/);
    if (classMapping) {
      const raw = classMapping[1];
      const list = raw.startsWith('{')
        ? [...raw.matchAll(/"([^"]*)"/g)].map((m) => m[1])
        : [raw.replace(/"/g, '')];
      bases.push(...list);
    }

    for (let i = 0; i < lines.length; i++) {
      const at = lines[i].search(/@(Get|Post|Put|Patch|Delete|Request)Mapping/);
      if (at === -1) continue;

      let text = lines[i].slice(at);
      let end = i;
      while (text.includes('(') && text.split('(').length > text.split(')').length) {
        end++;
        text += ' ' + (lines[end] || '').trim();
      }

      let verb = null;
      let subPaths = [];

      const shorthand = text.match(/^@(Get|Post|Put|Patch|Delete)Mapping/);
      if (shorthand) {
        verb = shorthand[1].toUpperCase();
        // A mapping may declare its path through "value" or through "path".
        const explicit = readPathAttribute(text, 'value');
        const array = readPathAttribute(text, 'path');
        if (array && array.length) {
          subPaths = array;
        } else if (explicit && explicit.length) {
          subPaths = explicit;
        } else if (!/\b(consumes|produces|headers|params)\s*=/.test(text)) {
          const m = text.match(/["']([^"']*)["']/);
          subPaths = m ? [m[1]] : [];
        } else {
          subPaths = [];
        }
      } else {
        const methods = text.match(/method\s*=\s*\{([^}]*)\}/);
        if (methods) {
          verb = methods[1]
            .split(',')
            .map((v) => v.trim().toUpperCase().replace('REQUESTMETHOD.', ''))
            .join(',');
        }
        // Only an explicit "path" attribute is a path. The value of "consumes"
        // (for example "multipart/form-data") must never be read as one.
        const array = readPathAttribute(text, 'path');
        subPaths = array || [];
      }
      if (!verb) continue;

      // A mapping without a path targets the base path of the controller.
      if (!subPaths.length) subPaths = [''];

      for (const base of bases.length ? bases : ['']) {
        for (const sub of subPaths) {
          const full = (base + '/' + sub).replace(/\/+/g, '/').replace(/\/$/, '') || '/';
          endpoints.push({
            verb,
            path: full,
            file: path.basename(file),
            line: end + 1,
          });
        }
      }
    }
  }

  // Remove the duplicates.
  const seen = new Set();
  return endpoints.filter((e) => {
    const key = e.verb + ' ' + e.path;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Collect the paths used by the catalogue. */
function readCataloguePaths() {
  const paths = new Set();
  const re = /E\(\s*'([^']+)'\s*,\s*'(GET|POST|PUT|PATCH|DELETE)'\s*,\s*'([^']+)'/g;
  for (const dir of CATALOG_DIRS) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
      const src = fs.readFileSync(path.join(dir, entry.name), 'utf8');
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(src)) !== null) paths.add(m[2] + ' ' + m[3]);
    }
  }
  return paths;
}

/** Normalise a path so that the placeholders can be compared. */
function normalise(p) {
  return p.replace(/\{[^}]+\}/g, '{}').replace(/\/+$/, '');
}

function run() {
  const endpoints = readEndpoints();
  const catalogue = readCataloguePaths();

  const catalogueNormalised = new Set(
    [...catalogue].map((entry) => {
      const i = entry.indexOf(' ');
      return entry.slice(0, i) + ' ' + normalise(entry.slice(i + 1));
    }),
  );

  const missing = endpoints.filter((e) => {
    const verbs = e.verb.split(',').map((v) => v.trim());
    return !verbs.some((v) => catalogueNormalised.has(v + ' ' + normalise(e.path)));
  });

  console.log(`Backend endpoints : ${endpoints.length}`);
  console.log(`Catalogue entries : ${catalogue.size}`);
  console.log(`Missing           : ${missing.length}`);

  if (missing.length) {
    console.log('\nEndpoints that are not covered by the catalogue:');
    missing.forEach((m) => console.log(`  ${m.verb}\t${m.path}\t(${m.file}:${m.line})`));
    console.log('\nAdd them to postman/catalog/ and rebuild the collections.');
    process.exit(1);
  }

  console.log('\nEvery backend endpoint is covered by the Postman catalogue.');
}

run();
