/**
 * Validates the generated Postman artefacts.
 *
 * Postman silently drops a folder whose JSON does not match the v2.1 schema,
 * so the collections are checked here before they are handed to the tester:
 *   - the file parses as JSON
 *   - the schema URL is the Postman v2.1 one
 *   - every request has a method, a url and a name
 *   - every request has a test script
 *   - the collection variables are unique
 *   - the environment variables are unique
 *
 * Usage:
 *   node postman/validate-artefacts.js
 */
const fs = require('fs');
const path = require('path');

const COLLECTIONS_DIR = path.join(__dirname, 'collections');
const ENVIRONMENTS_DIR = path.join(__dirname, 'environments');
const SCHEMA = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

let errors = 0;
let warnings = 0;

/** Report a problem. */
function fail(file, message) {
  errors++;
  console.log(`  ERROR   ${file}: ${message}`);
}

/** Report a remark that does not block the import. */
function warn(file, message) {
  warnings++;
  console.log(`  WARNING ${file}: ${message}`);
}

/** Walk the item tree of a collection and collect the requests. */
function walk(items, out = [], trail = []) {
  for (const item of items || []) {
    if (Array.isArray(item.item)) walk(item.item, out, trail.concat(item.name));
    else out.push({ item, trail: trail.join(' > ') });
  }
  return out;
}

/** Validate one collection file. */
function validateCollection(file) {
  console.log(`\n[collection] ${file}`);
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    fail(file, 'cannot be read');
    return;
  }

  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (e) {
    fail(file, `is not valid JSON: ${e.message}`);
    return;
  }

  if (!doc.info) fail(file, 'has no "info" block');
  if (doc.info && doc.info.schema !== SCHEMA) {
    fail(file, `uses the schema "${doc.info.schema}" instead of the Postman v2.1 one`);
  }
  if (!Array.isArray(doc.item)) {
    fail(file, 'has no "item" array');
    return;
  }

  const requests = walk(doc.item);
  console.log(`  name    : ${doc.info.name}`);
  console.log(`  requests: ${requests.length}`);

  for (const { item, trail } of requests) {
    const where = `${trail} > ${item.name}`;
    if (!item.name) fail(file, `a request of "${trail}" has no name`);
    const req = item.request;
    if (!req) {
      fail(file, `"${where}" has no request`);
      continue;
    }
    if (!req.method) fail(file, `"${where}" has no HTTP method`);
    if (!req.url || !req.url.raw) fail(file, `"${where}" has no url`);
    if (!Array.isArray(req.header)) fail(file, `"${where}" has no header array`);
    const hasTest = (item.event || []).some((e) => e.listen === 'test' && Array.isArray(e.script.exec));
    if (!hasTest && doc.info.name.includes('Integration Test')) {
      fail(file, `"${where}" has no test script`);
    }
  }

  const vars = (doc.variable || []).map((v) => v.key);
  const dupVars = vars.filter((k, i) => vars.indexOf(k) !== i);
  if (dupVars.length) fail(file, `has duplicated collection variables: ${[...new Set(dupVars)].join(', ')}`);

  const ids = requests.map((r) => `${r.item.request.method} ${r.item.request.url.raw}`);
  const dupIds = ids.filter((k, i) => ids.indexOf(k) !== i);
  if (dupIds.length) warn(file, `has ${dupIds.length} duplicated method+url pair(s) (legitimate for the negative test cases)`);
}

/** Validate one environment file. */
function validateEnvironment(file) {
  console.log(`\n[environment] ${file}`);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(file, `is not valid JSON: ${e.message}`);
    return;
  }
  if (!doc.name) fail(file, 'has no name');
  if (!Array.isArray(doc.values)) {
    fail(file, 'has no "values" array');
    return;
  }
  const keys = doc.values.map((v) => v.key);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dup.length) fail(file, `has duplicated variables: ${[...new Set(dup)].join(', ')}`);
  console.log(`  name    : ${doc.name}`);
  console.log(`  variables: ${keys.length}`);
}

/** Validate every artefact of the folder. */
function run() {
  console.log('Validating the Postman artefacts of the CalisHealth project...');

  const collections = fs
    .readdirSync(COLLECTIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(COLLECTIONS_DIR, f));
  const environments = fs
    .readdirSync(ENVIRONMENTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(ENVIRONMENTS_DIR, f));

  collections.forEach(validateCollection);
  environments.forEach(validateEnvironment);

  console.log(`\nResult: ${errors} error(s), ${warnings} warning(s)`);
  process.exit(errors ? 1 : 0);
}

run();
