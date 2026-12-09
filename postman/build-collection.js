/**
 * Builds the CalisHealth Postman collection (v2.1 schema) from the catalogue.
 *
 * Usage:
 *   node postman/build-collection.js
 *
 * Output:
 *   postman/collections/CalisHealth Integration Test.postman_collection.json
 */
const fs = require('fs');
const path = require('path');
const { all } = require('./catalog');
const { ROLE, TOKEN_VAR } = require('./catalog/_helpers');
const { resolveTest } = require('./assertions');
const {
  buildProcedure,
  buildPreConditions,
  buildExpected,
} = require('./catalog/_detail');

const OUT_DIR = path.join(__dirname, 'collections');
const OUT_FILE = path.join(OUT_DIR, 'CalisHealth Integration Test.postman_collection.json');

/** Collection-level variables shared by every request. */
const collectionVariables = [
  { key: 'baseUrl', value: 'http://localhost:8080', type: 'string' },
  { key: 'apiUrl', value: '{{baseUrl}}/api', type: 'string' },
  { key: 'memberToken', value: '', type: 'string' },
  { key: 'adminToken', value: '', type: 'string' },
  { key: 'contentToken', value: '', type: 'string' },
  { key: 'memberEmail', value: 'demo.member@calishealth.com', type: 'string' },
  { key: 'memberPassword', value: 'Test@123', type: 'string' },
  { key: 'adminEmail', value: 'admin@calishealth.com', type: 'string' },
  { key: 'adminPassword', value: 'Test@123', type: 'string' },
  { key: 'contentEmail', value: 'contentmanager@calishealth.com', type: 'string' },
  { key: 'contentPassword', value: 'Test@123', type: 'string' },
  { key: 'memberId', value: '', type: 'string' },
  { key: 'verifyToken', value: '', type: 'string' },
  { key: 'resetToken', value: '', type: 'string' },
  { key: 'expiredResetToken', value: '', type: 'string' },
  { key: 'aiSessionId', value: '', type: 'string' },
  { key: 'scheduleEntryId', value: '', type: 'string' },
  { key: 'sessionId', value: '', type: 'string' },
  { key: 'otherMemberSessionId', value: '', type: 'string' },
  { key: 'workoutSessionId', value: '', type: 'string' },
  { key: 'systemExerciseId', value: '', type: 'string' },
  { key: 'systemWorkoutId', value: '', type: 'string' },
  { key: 'memberExerciseId', value: '', type: 'string' },
  { key: 'rejectedExerciseId', value: '', type: 'string' },
  { key: 'otherMemberExerciseId', value: '', type: 'string' },
  { key: 'communityWorkoutId', value: '', type: 'string' },
  { key: 'myWorkoutId', value: '', type: 'string' },
  { key: 'otherMemberWorkoutId', value: '', type: 'string' },
  { key: 'notificationId', value: '', type: 'string' },
  { key: 'feedbackId', value: '', type: 'string' },
  { key: 'stepId', value: '', type: 'string' },
  { key: 'ruleId', value: '', type: 'string' },
  { key: 'templateCode', value: '', type: 'string' },
  { key: 'exerciseCode', value: 'PULL_UP', type: 'string' },
  { key: 'workoutCode', value: '', type: 'string' },
  { key: 'demoVideoFileName', value: '', type: 'string' },
  { key: 'anatomyImageFileName', value: '', type: 'string' },
  { key: 'surveyCode', value: 'CALISHEALTH_ONBOARDING', type: 'string' },
  { key: 'stepCode', value: '', type: 'string' },
  { key: 'levelId', value: '', type: 'string' },
  { key: 'progressionRuleId', value: '', type: 'string' },
  { key: 'dailyPlanTemplateCode', value: '', type: 'string' },
  { key: 'mediaId', value: '', type: 'string' },
];

/** Build the request URL object (path + query + host). */
function buildUrl(entry) {
  // The host is the server root and the path keeps the "/api" prefix of the
  // endpoint, so the final URL is "<baseUrl>/api/..." and never "/api/api/...".
  const raw = `{{baseUrl}}${entry.path}`;
  const segments = raw.split('/').filter((s) => s !== '');
  return {
    raw,
    host: ['{{baseUrl}}'],
    // Postman substitutes "{{variable}}" inside the path on its own, so the
    // placeholders are rewritten into the template of the variable that holds
    // the value.
    path: segments.slice(1).map((segment) => resolvePathSegment(entry, segment)),
  };
}

/**
 * Rewrite one path segment into the template Postman resolves.
 *
 * "{sessionId}" becomes "{{sessionId}}" and "{id}" becomes "{{systemExerciseId}}"
 * when the catalogue pins that name to another variable. A fixed value such as
 * "GOALS" stays untouched.
 */
function resolvePathSegment(entry, segment) {
  const m = segment.match(/^\{([a-zA-Z0-9_]+)\}$/);
  if (!m) return segment;
  const name = m[1];
  const pinned = entry.pathValues && entry.pathValues[name];
  if (pinned) {
    if (String(pinned).startsWith('{{')) return String(pinned);
    // A fixed value such as "GOALS" is sent as it is.
    return String(pinned);
  }
  return `{{${name}}}`;
}

/** Build the query array of a request. */
function buildQuery(entry) {
  if (!entry.query) return [];
  return Object.entries(entry.query).map(([key, value]) => ({
    key,
    value: String(value),
    disabled: false,
  }));
}

/** Build the header array of a request. */
function buildHeaders(entry) {
  const headers = [
    { key: 'Accept', value: 'application/json', disabled: false },
  ];

  if (entry.role !== ROLE.NONE) {
    const tokenVar = TOKEN_VAR[entry.role] || 'memberToken';
    headers.push({
      key: 'Authorization',
      value: `Bearer {{${tokenVar}}}`,
      disabled: false,
      description: 'JWT of the role that owns this endpoint. Replace the collection variable with the token returned by the login request.',
    });
  } else {
    headers.push({
      key: 'Authorization',
      value: '',
      disabled: true,
      description: 'This endpoint is public — no Authorization header is sent.',
    });
  }

  if (entry.body && !entry.form) {
    headers.push({ key: 'Content-Type', value: 'application/json', disabled: false });
  }

  return headers;
}

/** Build the body of a request (raw JSON or multipart form-data). */
function buildBody(entry) {
  if (entry.form) {
    return {
      mode: 'formdata',
      formdata: Object.entries(entry.form).map(([key, value]) => ({
        key,
        type: String(value).startsWith('@') ? 'file' : 'text',
        value: String(value),
        ...(String(value).startsWith('@')
          ? { src: String(value).slice(1) }
          : { contentType: 'application/json' }),
        disabled: false,
      })),
    };
  }

  if (entry.body) {
    return {
      mode: 'raw',
      raw: JSON.stringify(entry.body, null, 2),
      options: { raw: { language: 'json' } },
    };
  }

  return undefined;
}

/**
 * Capture the JWT returned by the login endpoint into the collection variable
 * that belongs to the role of the account.
 *
 * The collection ships with empty "memberToken" / "adminToken" /
 * "contentToken" variables. Without this helper the tester has to copy the
 * token by hand after every login, which is error prone. The script inspects
 * the email of the request body and stores the token in the matching variable.
 */
function buildTokenCapture(entry) {
  if (entry.method !== 'POST' || !/\/api\/auth\/login$/.test(entry.path)) return null;
  return [
    '// Auto sign-in: store the returned JWT in the collection variable of the role.',
    "if (pm.response.code === 200) {",
    '    var __body = pm.response.json();',
    '    if (__body && __body.token) {',
    '        var __role = String(__body.role || "");',
    "        if (__role.indexOf('ADMIN') !== -1) {",
    "            pm.collectionVariables.set('adminToken', __body.token);",
    "        } else if (__role.indexOf('CONTENT') !== -1) {",
    "            pm.collectionVariables.set('contentToken', __body.token);",
    '        } else {',
    "            pm.collectionVariables.set('memberToken', __body.token);",
    '        }',
    '    }',
    '}',
  ];
}

/**
 * Resolve the "{placeholder}" segments of a path against the collection
 * variables.
 *
 * Postman only substitutes "{{variable}}" inside the raw URL - a segment like
 * "{sessionId}" is sent literally and the backend answers HTTP 400. The
 * catalogue uses the "{name}" notation because it mirrors the OpenAPI spec,
 * so the pre-request script swaps every segment for the value of the matching
 * collection variable before the request leaves Postman.
 */
function buildPathResolver(entry) {
  const vars = (entry.path.match(/\{[a-zA-Z0-9_]+\}/g) || []).map((v) => v.slice(1, -1));
  if (!vars.length) return null;
  // The catalogue may pin a path variable to a fixed value ("GOALS"); such a
  // value wins over the collection variable.
  const fixed = {};
  for (const name of vars) {
    const value = entry.pathValues && entry.pathValues[name];
    if (value && !String(value).startsWith('{{')) fixed[name] = String(value);
  }
  // Every variable that is not pinned is looked up on the server when it is
  // still empty, so the tester does not have to copy an id by hand.
  const lookups = vars.filter((name) => !fixed[name] && ID_LOOKUP[name]);
  const lines = [];

  for (const name of lookups) {
    const l = ID_LOOKUP[name];
    const tokenVar = TOKEN_VAR[l.role] || 'memberToken';
    lines.push(
      `// Look up the "${name}" of an existing object (only when it is still empty).`,
      `if (!pm.variables.get(${JSON.stringify(name)})) {`,
      '    try {',
      `        var __lookup = pm.sendRequest({`,
      `            url: pm.variables.replaceIn('{{baseUrl}}${l.path}'),`,
      "            method: 'GET',",
      '            header: {',
      "                Accept: 'application/json',",
      `                Authorization: 'Bearer {{${tokenVar}}}'`,
      '            }',
      '        });',
      '        if (__lookup.code === 200) {',
      '            var __data = __lookup.json();',
      '            var __candidates = (Array.isArray(__data) && __data.length) ? __data :',
      '                (Array.isArray(__data.items) && __data.items.length ? __data.items :',
      '                (Array.isArray(__data.content) && __data.content.length ? __data.content : []));',
      '            if (__candidates.length) {',
      `                var __first = __candidates[${l.index || 0}];`,
      `                var __id = __first && (__first.${l.idField} !== undefined ? __first.${l.idField} : __first.id);`,
      '                if (__id !== undefined && __id !== null) {',
      `                    pm.collectionVariables.set(${JSON.stringify(name)}, String(__id));`,
      '                }',
      '            }',
      '        }',
      '    } catch (__e) { /* the lookup is best effort */ }',
      '}',
    );
  }

  lines.push(
    '// Resolve the path placeholders against the collection variables.',
    `var __vars = ${JSON.stringify(vars)};`,
    `var __fixed = ${JSON.stringify(fixed)};`,
    'var __url = pm.request.url.toString();',
    'var __changed = false;',
    '__vars.forEach(function (__name) {',
    '    var __value = __fixed[__name] || pm.variables.get(__name);',
    '    if (__value) {',
    "        var __needle = '{' + __name + '}';",
    '        if (__url.indexOf(__needle) !== -1) {',
    '            __url = __url.split(__needle).join(encodeURIComponent(__value));',
    '            __changed = true;',
    '        }',
    '    }',
    '});',
    'if (__changed) {',
    '    pm.request.url = __url;',
    '}',
  );
  return lines;
}

/**
 * Store the id of the object a request has just created.
 *
 * Several test cases work with an object that only exists at run time (a
 * survey session, a member exercise, a notification). The catalogue marks
 * those requests with a "capture" block and the test script stores the id in
 * a collection variable, so the following requests can address the object
 * without the tester copying an id by hand.
 */
function buildCapture(entry) {
  if (!entry.capture) return null;
  const c = entry.capture;
  const from = c.from || 'body';
  const key = c.key || 'id';
  const lines = [
    `// Store the id of the created object in the "${c.var}" collection variable.`,
    'if (pm.response.code >= 200 && pm.response.code < 300) {',
  ];
  if (from === 'json') {
    lines.push(
      '    var __captured = pm.response.json();',
      `    var __value = __captured && __captured.${key};`,
      '    if (__value) {',
      `        pm.collectionVariables.set(${JSON.stringify(c.var)}, String(__value));`,
      '    }',
    );
  } else if (from === 'header') {
    lines.push(
      `    var __value = pm.response.headers.get(${JSON.stringify(key)});`,
      '    if (__value) {',
      `        pm.collectionVariables.set(${JSON.stringify(c.var)}, String(__value));`,
      '    }',
    );
  } else {
    lines.push(
      '    var __captured = pm.response.json();',
      `    var __value = __captured && (__captured.${key} || (__captured.data && __captured.data.${key}));`,
      '    if (__value) {',
      `        pm.collectionVariables.set(${JSON.stringify(c.var)}, String(__value));`,
      '    }',
    );
  }
  lines.push('}');
  return lines;
}

/**
 * Where to find the id of the objects the catalogue addresses by variable.
 *
 * The catalogue only says "the selected system exercise" - the concrete id
 * lives in the database. This table maps every id variable to the listing
 * endpoint that returns it, so the collection can look the id up on its own
 * instead of asking the tester to copy it by hand.
 */
const ID_LOOKUP = {
  memberId: { path: '/api/admin/users', role: 'admin', idField: 'id' },
  systemExerciseId: { path: '/api/v1/library/exercises', role: 'member', idField: 'id' },
  systemWorkoutId: { path: '/api/v1/library/system-workouts', role: 'member', idField: 'id' },
  memberExerciseId: { path: '/api/v1/library/personal-exercises', role: 'member', idField: 'id' },
  myWorkoutId: { path: '/api/v1/library/my-workouts', role: 'member', idField: 'id' },
  communityWorkoutId: { path: '/api/v1/library/system-workouts', role: 'member', idField: 'id' },
  otherMemberExerciseId: { path: '/api/v1/library/personal-exercises', role: 'member', idField: 'id', index: 1 },
  otherMemberWorkoutId: { path: '/api/v1/library/my-workouts', role: 'member', idField: 'id', index: 1 },
  notificationId: { path: '/api/admin/notifications', role: 'admin', idField: 'id' },
  feedbackId: { path: '/api/admin/feedback', role: 'admin', idField: 'id' },
  scheduleEntryId: { path: '/api/member/schedule/current', role: 'member', idField: 'id' },
  workoutSessionId: { path: '/api/member/tracking/workout-sessions', role: 'member', idField: 'id' },
  sessionId: { path: '/api/survey-sessions?surveyCode=CALISHEALTH_ONBOARDING', role: 'member', idField: 'sessionId' },
  ruleId: { path: '/api/member/form-rules', role: 'member', idField: 'id' },
  templateCode: { path: '/api/v1/library/system-workouts', role: 'member', idField: 'code' },
  workoutCode: { path: '/api/v1/library/system-workouts', role: 'member', idField: 'code' },
  exerciseCode: { path: '/api/v1/library/exercises', role: 'member', idField: 'exerciseCode' },
  stepId: { path: '/api/surveys/CALISHEALTH_ONBOARDING', role: 'member', idField: 'id' },
  levelId: { path: '/api/content/level-benchmarks', role: 'content', idField: 'id' },
  progressionRuleId: { path: '/api/content/progression-rules', role: 'content', idField: 'id' },
  dailyPlanTemplateCode: { path: '/api/content/daily-plan-templates', role: 'content', idField: 'code' },
  mediaId: { path: '/api/admin/storage/media', role: 'admin', idField: 'id' },
  aiSessionId: { path: '/api/member/ai-support/sessions', role: 'member', idField: 'id' },
  rejectedExerciseId: { path: '/api/v1/library/personal-exercises', role: 'member', idField: 'id' },
  memberExerciseIdRejected: { path: '/api/v1/library/personal-exercises', role: 'member', idField: 'id' },
};

/**
 * Look up the id of an object that already exists on the server.
 *
 * Many test cases address an object that the run itself does not create (a
 * seeded system exercise, a workout, the member profile). Instead of asking
 * the tester to copy an id by hand, the pre-request script queries the
 * listing endpoint and stores the first id in a collection variable.
 *
 * The lookup runs only when the variable is still empty, so a value that was
 * captured by an earlier request always wins.
 */
function buildAutoLookup(entry) {
  if (!entry.lookup) return null;
  const l = entry.lookup;
  const tokenVar = TOKEN_VAR[entry.role] || 'memberToken';
  const bodyPath = l.pick || 'items[0]';
  const lines = [
    `// Look up the "${l.var}" of an existing object (only when it is still empty).`,
    `if (!pm.variables.get(${JSON.stringify(l.var)})) {`,
    '    try {',
    `        var __lookup = pm.sendRequest({`,
    `            url: '{{baseUrl}}${l.path}',`,
    "            method: 'GET',",
    '            header: {',
    "                Accept: 'application/json',",
    `                Authorization: 'Bearer {{${tokenVar}}}'`,
    '            }',
    '        });',
    '        if (__lookup.code === 200) {',
    '            var __data = __lookup.json();',
  ];
  if (l.from === 'root') {
    lines.push(
      `            var __candidates = Array.isArray(__data) ? __data : (Array.isArray(__data.${bodyPath}) ? __data.${bodyPath} : []);`,
    );
  } else {
    lines.push(
      `            var __candidates = (Array.isArray(__data) && __data.length) ? __data : (Array.isArray(__data.items) && __data.items.length ? __data.items : (Array.isArray(__data.content) && __data.content.length ? __data.content : []));`,
    );
  }
  lines.push(
    `            if (__candidates.length) {`,
    `                var __first = __candidates[${l.index || 0}];`,
    `                var __id = __first && (${l.idField || 'id'});`,
    '                if (__id === undefined || __id === null) __id = __first && __first.id;',
    '                if (__id === undefined || __id === null) __id = __first && __first.exerciseCode;',
    '                if (__id !== undefined && __id !== null) {',
    `                    pm.collectionVariables.set(${JSON.stringify(l.var)}, String(__id));`,
    '                }',
    '            }',
    '        }',
    '    } catch (__e) { /* the lookup is best effort */ }',
    '}',
  );
  return lines;
}

/** Build the test script of a request. */
function buildTests(entry) {
  const expected = entry.expect.map((s) => `pm.response.code === ${s}`).join(' || ');
  const lines = [
    `pm.test('Status code is ${entry.expect.join(' or ')}', function () {`,
    `    pm.expect(${expected}).to.be.true;`,
    '});',
  ];

  if (entry.role !== ROLE.NONE) {
    lines.push(
      "pm.test('Response is JSON', function () {",
      "    const __ct = pm.response.headers.get('Content-Type') || '';",
      "    // The status code assertion above already reports the real failure.",
      "    // This check only has to make sure a successful answer really is JSON.",
      "    pm.expect(__ct.includes('application/json') || pm.response.code >= 400).to.be.true;",
      '});',
    );
  }

  for (const t of entry.tests) {
    const assertion = resolveTest(t);
    lines.push(
      `pm.test(${JSON.stringify(t)}, function () {`,
      `    ${assertion}`,
      '});',
    );
  }

  return lines.join('\n');
}

/** Build one request item. */
function buildItem(entry) {
  const url = buildUrl(entry);
  const method = entry.method.toLowerCase();

  const exec = buildTests(entry).split('\n');
  const capture = buildTokenCapture(entry);
  if (capture) exec.push(...capture);
  const stored = buildCapture(entry);
  if (stored) exec.push(...stored);

  const prerequest = buildPathResolver(entry);
  const lookup = buildAutoLookup(entry);
  const prerequestScript = [...(lookup || []), ...(prerequest || [])];

  return {
    name: `${entry.method} ${entry.path}`,
    request: {
      method: entry.method,
      header: buildHeaders(entry),
      body: buildBody(entry),
      url,
      description: [
        entry.desc,
        '',
        'Pre-conditions:',
        ...buildPreConditions(entry).map((p) => `  ${p}`),
        '',
        'Test procedure:',
        ...buildProcedure(entry).map((p) => `  ${p}`),
        '',
        'Expected results:',
        ...buildExpected(entry).map((e) => `  ${e}`),
      ].join('\n'),
    },
    event: [
      ...(prerequestScript.length
        ? [
          {
            listen: 'prerequest',
            script: {
              type: 'text/javascript',
              exec: prerequestScript,
            },
          },
        ]
        : []),
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec,
        },
      },
    ],
    response: [],
  };
}

/** Group the entries by feature and by section, preserving the catalogue order. */
function group() {
  const features = [];
  for (const entry of all) {
    let feature = features.find((f) => f.name === entry.feature);
    if (!feature) {
      feature = { name: entry.feature, sections: [] };
      features.push(feature);
    }
    let section = feature.sections.find((s) => s.name === entry.section);
    if (!section) {
      section = { name: entry.section, entries: [] };
      feature.sections.push(section);
    }
    section.entries.push(entry);
  }
  return features;
}

function build() {
  const features = group().map((feature) => ({
    name: feature.name,
    item: feature.sections.map((section) => ({
      name: section.name,
      item: section.entries.map(buildItem),
    })),
  }));

  const collection = {
    info: {
      name: 'CalisHealth Integration Test',
      _postman_id: 'calishealth-integration-test',
      description:
        'Integration test collection for the CalisHealth platform (SEP490_G9).\n\n' +
        'It covers every REST endpoint exposed by the Spring Boot backend, grouped by the ' +
        'feature sheets of the "Report-5.2_Integration Test.xlsx" document.\n\n' +
        'How to use:\n' +
        '1. Set the collection variable "baseUrl" to the address of the running server (default http://localhost:8080).\n' +
        '2. Run "Authentication > Login > Login successfully with valid email and password" and copy the ' +
        '"token" value of the response into the collection variable "memberToken".\n' +
        '3. Repeat the step for an ADMIN and a CONTENT_MANAGER account to fill "adminToken" and "contentToken".\n' +
        '4. Run the whole collection (or a single folder) to execute the integration tests.\n\n' +
        'Every request carries its own assertions so the run report shows exactly which ' +
        'behaviour each test case establishes.',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: features,
    // No collection level auth: every request sets its own Authorization
    // header, otherwise the collection bearer would override it and every
    // request would be sent with the token of the first role.
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [
            '// Keep the member token in sync so the requests of the next folders can reuse it.',
            '// Only a successful MEMBER login sets it - the ADMIN and CONTENT_MANAGER',
            '// logins store their own token in "adminToken" / "contentToken".',
            "if (pm.response.code === 200 && pm.response.json() && pm.response.json().token) {",
            "    if (pm.response.json().role === 'MEMBER') {",
            "        pm.collectionVariables.set('memberToken', pm.response.json().token);",
            '    }',
            '}',
          ],
        },
      },
    ],
    variable: collectionVariables,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(collection, null, 2), 'utf8');

  const count = all.length;
  console.log(`Wrote ${OUT_FILE}`);
  console.log(`  features : ${features.length}`);
  features.forEach((f) => {
    const n = f.item.reduce((acc, s) => acc + s.item.length, 0);
    console.log(`    - ${f.name} (${n} requests, ${f.item.length} sections)`);
  });
  console.log(`  requests : ${count}`);
}

build();
