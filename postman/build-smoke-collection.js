/**
 * Builds the "CalisHealth Smoke Test" Postman collection.
 *
 * A small, fast collection that only checks that the backend is alive and that
 * the three roles can authenticate. It is the collection to import when the
 * tester wants a quick sanity check of a deployment before running the full
 * "CalisHealth Integration Test" collection.
 *
 * Usage:
 *   node postman/build-smoke-collection.js
 *
 * Output:
 *   postman/collections/CalisHealth Smoke Test.postman_collection.json
 */
const fs = require('fs');
const path = require('path');
const { resolveTest } = require('./assertions');

const OUT_DIR = path.join(__dirname, 'collections');
const OUT_FILE = path.join(OUT_DIR, 'CalisHealth Smoke Test.postman_collection.json');

/** Collection variables shared by every request. */
const collectionVariables = [
  { key: 'baseUrl', value: 'http://localhost:8080', type: 'string' },
  { key: 'apiUrl', value: '{{baseUrl}}/api', type: 'string' },
  { key: 'memberToken', value: '', type: 'string' },
  { key: 'adminToken', value: '', type: 'string' },
  { key: 'contentToken', value: '', type: 'string' },
  { key: 'memberEmail', value: 'member.calishealth@gmail.com', type: 'string' },
  { key: 'memberPassword', value: 'P@ssword1', type: 'string' },
  { key: 'adminEmail', value: 'admin@calishealth.local', type: 'string' },
  { key: 'adminPassword', value: 'P@ssword1', type: 'string' },
  { key: 'contentEmail', value: 'content.manager@calishealth.local', type: 'string' },
  { key: 'contentPassword', value: 'P@ssword1', type: 'string' },
];

/**
 * One smoke-test request.
 *
 * @param {string} name      the display name of the request
 * @param {string} method    the HTTP verb
 * @param {string} path      the path below /api
 * @param {object} opts
 * @param {string} opts.tokenVar   the collection variable holding the JWT (null = public)
 * @param {object} opts.body       the JSON body
 * @param {object} opts.query      the query string parameters
 * @param {number[]} opts.expect   the accepted HTTP status codes
 * @param {string[]} opts.tests    extra pm.test assertions
 * @param {string} opts.desc       the description of the request
 */
function R(name, method, path, opts) {
  const o = opts || {};
  return {
    name,
    method,
    path,
    tokenVar: o.tokenVar === undefined ? null : o.tokenVar,
    body: o.body,
    query: o.query,
    expect: o.expect || [200],
    tests: o.tests || [],
    desc: o.desc || '',
  };
}

/** The requests of the smoke collection, grouped by folder. */
const FOLDERS = [
  {
    name: '00 - Server health',
    items: [
      R('GET /api/public/maintenance/service-status', 'GET', '/api/public/maintenance/service-status', {
        query: { serviceKey: 'MEMBER_APP_ACCESS' },
        expect: [200],
        desc: 'The simplest public endpoint. When it answers, the Spring Boot application is up and the routing works.',
        tests: ['Response body is not empty'],
      }),
      R('GET /api/surveys/{surveyCode}', 'GET', '/api/surveys/CALISHEALTH_ONBOARDING', {
        tokenVar: 'memberToken',
        expect: [200, 401, 404],
        desc: 'Reads the definition of the onboarding survey. Confirms the database is reachable.',
      }),
      R('GET /api/public/library/exercises', 'GET', '/api/public/library/exercises', {
        expect: [200],
        desc: 'Reads the public exercise catalogue. Confirms the seeded content is available.',
        tests: ['Response body is not empty'],
      }),
    ],
  },
  {
    name: '01 - Authentication',
    items: [
      R('POST /api/auth/login (member)', 'POST', '/api/auth/login', {
        body: { email: '{{memberEmail}}', password: '{{memberPassword}}' },
        expect: [200],
        desc: 'Signs in with the MEMBER account and stores the JWT in the collection variable "memberToken".',
        tests: [
          'Response body has a non-empty "token" property',
          'Response body "role" equals "MEMBER"',
        ],
      }),
      R('GET /api/auth/me (member)', 'GET', '/api/auth/me', {
        tokenVar: 'memberToken',
        expect: [200],
        desc: 'Reads the profile of the signed-in member with the stored token.',
        tests: ['Response body "email" equals "{{memberEmail}}"'],
      }),
      R('POST /api/auth/login (content manager)', 'POST', '/api/auth/login', {
        body: { email: '{{contentEmail}}', password: '{{contentPassword}}' },
        expect: [200],
        desc: 'Signs in with the CONTENT_MANAGER account and stores the JWT in "contentToken".',
        tests: [
          'Response body has a non-empty "token" property',
          'Response body "role" equals "CONTENT_MANAGER"',
        ],
      }),
      R('POST /api/auth/login (admin)', 'POST', '/api/auth/login', {
        body: { email: '{{adminEmail}}', password: '{{adminPassword}}' },
        expect: [200],
        desc: 'Signs in with the ADMIN account and stores the JWT in "adminToken".',
        tests: [
          'Response body has a non-empty "token" property',
          'Response body "role" equals "ADMIN"',
        ],
      }),
      R('GET /api/auth/me (unauthenticated)', 'GET', '/api/auth/me', {
        expect: [401],
        desc: 'A protected endpoint must reject a request that carries no Authorization header.',
      }),
    ],
  },
  {
    name: '02 - Member area',
    items: [
      R('GET /api/dashboard', 'GET', '/api/dashboard', {
        tokenVar: 'memberToken',
        expect: [200],
        desc: 'Reads the member dashboard payload.',
      }),
      R('GET /api/member/schedule/current', 'GET', '/api/member/schedule/current', {
        tokenVar: 'memberToken',
        expect: [200, 404],
        desc: 'Reads the active training plan of the member.',
      }),
      R('GET /api/member/tracking/overview', 'GET', '/api/member/tracking/overview', {
        tokenVar: 'memberToken',
        expect: [200],
        desc: 'Reads the health tracking overview of the member.',
      }),
      R('GET /api/v1/library/exercises', 'GET', '/api/v1/library/exercises', {
        tokenVar: 'memberToken',
        expect: [200],
        desc: 'Reads the exercise library.',
      }),
      R('GET /api/v1/library/overview', 'GET', '/api/v1/library/overview', {
        tokenVar: 'memberToken',
        expect: [200],
        desc: 'Reads the counters of the exercise and workout library.',
      }),
    ],
  },
  {
    name: '03 - Content manager area',
    items: [
      R('GET /api/content/exercises', 'GET', '/api/content/exercises', {
        tokenVar: 'contentToken',
        expect: [200],
        desc: 'Lists the system exercises managed by the content manager.',
      }),
      R('GET /api/content/workouts', 'GET', '/api/content/workouts', {
        tokenVar: 'contentToken',
        expect: [200],
        desc: 'Lists the system workouts managed by the content manager.',
      }),
      R('GET /api/content/dashboard/member-levels', 'GET', '/api/content/dashboard/member-levels', {
        tokenVar: 'contentToken',
        expect: [200],
        desc: 'Reads the level distribution of the members.',
      }),
      R('GET /api/content/exercises (member is forbidden)', 'GET', '/api/content/exercises', {
        tokenVar: 'memberToken',
        expect: [403],
        desc: 'A MEMBER account must not reach the content management endpoints.',
      }),
    ],
  },
  {
    name: '04 - Admin area',
    items: [
      R('GET /api/admin/dashboard/overview', 'GET', '/api/admin/dashboard/overview', {
        tokenVar: 'adminToken',
        expect: [200],
        desc: 'Reads the system-wide counters of the admin dashboard.',
      }),
      R('GET /api/admin/users', 'GET', '/api/admin/users', {
        tokenVar: 'adminToken',
        expect: [200],
        desc: 'Lists the accounts of the platform.',
      }),
      R('GET /api/admin/notifications', 'GET', '/api/admin/notifications', {
        tokenVar: 'adminToken',
        expect: [200],
        desc: 'Lists the notifications created by the administrators.',
      }),
      R('GET /api/admin/maintenance-schedules', 'GET', '/api/admin/maintenance-schedules', {
        tokenVar: 'adminToken',
        expect: [200],
        desc: 'Lists the maintenance schedules.',
      }),
      R('GET /api/admin/dashboard/overview (member is forbidden)', 'GET', '/api/admin/dashboard/overview', {
        tokenVar: 'memberToken',
        expect: [403],
        desc: 'A MEMBER account must not reach the admin endpoints.',
      }),
    ],
  },
];

/** Build the URL object of a request. */
function buildUrl(item) {
  // The host is the server root and the path keeps the "/api" prefix of the
  // endpoint, so the final URL is "<baseUrl>/api/..." and never "/api/api/...".
  const raw = `{{baseUrl}}${item.path}`;
  const segments = raw.split('/').filter((s) => s !== '');
  const url = {
    raw,
    host: ['{{baseUrl}}'],
    path: segments.slice(1),
  };
  if (item.query) {
    url.query = Object.entries(item.query).map(([key, value]) => ({
      key,
      value: String(value),
      disabled: false,
    }));
  }
  return url;
}

/** Build the header array of a request. */
function buildHeaders(item) {
  const headers = [{ key: 'Accept', value: 'application/json', disabled: false }];
  if (item.tokenVar) {
    headers.push({
      key: 'Authorization',
      value: `Bearer {{${item.tokenVar}}}`,
      disabled: false,
      description: `JWT stored in the collection variable "${item.tokenVar}".`,
    });
  } else {
    headers.push({
      key: 'Authorization',
      value: '',
      disabled: true,
      description: 'Public endpoint - no Authorization header is sent.',
    });
  }
  if (item.body) headers.push({ key: 'Content-Type', value: 'application/json', disabled: false });
  return headers;
}

/** Build the test script of a request. */
function buildTests(item) {
  const expected = item.expect.map((s) => `pm.response.code === ${s}`).join(' || ');
  const lines = [
    `pm.test('Status code is ${item.expect.join(' or ')}', function () {`,
    `    pm.expect(${expected}).to.be.true;`,
    '});',
  ];

  for (const t of item.tests) {
    const assertion = resolveTest(t);
    lines.push(
      `pm.test(${JSON.stringify(t)}, function () {`,
      `    ${assertion}`,
      '});',
    );
  }

  // The login requests store their token in the matching collection variable so
  // that the following folders can reuse it without any manual copy.
  if (item.method === 'POST' && /\/api\/auth\/login$/.test(item.path)) {
    const email = item.body.email;
    lines.push(
      '// Auto sign-in: store the JWT in the collection variable of the role.',
      'if (pm.response.code === 200) {',
      '    var __body = pm.response.json();',
      '    if (__body && __body.token) {',
      `        var __email = String(${JSON.stringify(email)});`,
      "        if (__email.indexOf('admin') !== -1) {",
      "            pm.collectionVariables.set('adminToken', __body.token);",
      "        } else if (__email.indexOf('content') !== -1) {",
      "            pm.collectionVariables.set('contentToken', __body.token);",
      '        } else {',
      "            pm.collectionVariables.set('memberToken', __body.token);",
      '        }',
      '    }',
      '}',
    );
  }

  return lines.join('\n');
}

/** Build one request item. */
function buildItem(item) {
  return {
    name: item.name,
    request: {
      method: item.method,
      header: buildHeaders(item),
      body: item.body
        ? { mode: 'raw', raw: JSON.stringify(item.body, null, 2), options: { raw: { language: 'json' } } }
        : undefined,
      url: buildUrl(item),
      description: item.desc,
    },
    event: [
      {
        listen: 'test',
        script: { type: 'text/javascript', exec: buildTests(item).split('\n') },
      },
    ],
    response: [],
  };
}

function build() {
  const collection = {
    info: {
      name: 'CalisHealth Smoke Test',
      _postman_id: 'calishealth-smoke-test',
      description:
        'Quick health check of the CalisHealth backend (SEP490_G9).\n\n' +
        'It verifies that the server is up, that the database is reachable and that the ' +
        'MEMBER, CONTENT_MANAGER and ADMIN accounts can sign in. It also checks that the ' +
        'role based access control rejects a member on the admin and content endpoints.\n\n' +
        'How to use:\n' +
        '1. Import this collection and the "CalisHealth Local" environment.\n' +
        '2. Set the environment variable "baseUrl" to the address of the running server ' +
        '(default http://localhost:8080).\n' +
        '3. Run the whole collection (Runner -> Run). The login requests store their JWT ' +
        'automatically, so no manual token copy is needed.\n\n' +
        'Use the "CalisHealth Integration Test" collection for the full endpoint coverage.',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: FOLDERS.map((folder) => ({
      name: folder.name,
      item: folder.items.map(buildItem),
    })),
    // No collection level auth: every request sets its own Authorization
    // header, otherwise the collection bearer would override it and every
    // request would be sent with the token of the first role.
    variable: collectionVariables,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(collection, null, 2), 'utf8');

  const total = FOLDERS.reduce((acc, f) => acc + f.items.length, 0);
  console.log(`Wrote ${OUT_FILE}`);
  FOLDERS.forEach((f) => console.log(`  - ${f.name} (${f.items.length} requests)`));
  console.log(`  requests : ${total}`);
}

build();
