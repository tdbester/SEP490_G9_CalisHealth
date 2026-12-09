/**
 * Builds the "CalisHealth API Reference" Postman collection.
 *
 * A flat, read-mostly catalogue of every REST endpoint of the backend. It has
 * no assertions, so it can be used as a quick reference inside the Postman app
 * (search an endpoint, send it, look at the payload) without the noise of a
 * test run. The requests are grouped the same way as the Integration Test
 * collection so the tester can navigate both in parallel.
 *
 * Usage:
 *   node postman/build-reference-collection.js
 *
 * Output:
 *   postman/collections/CalisHealth API Reference.postman_collection.json
 */
const fs = require('fs');
const path = require('path');
const { all } = require('./catalog');
const { ROLE, TOKEN_VAR } = require('./catalog/_helpers');

const OUT_DIR = path.join(__dirname, 'collections');
const OUT_FILE = path.join(OUT_DIR, 'CalisHealth API Reference.postman_collection.json');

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

/** Build the URL object of a request. */
function buildUrl(entry) {
  // The host is the server root and the path keeps the "/api" prefix of the
  // endpoint, so the final URL is "<baseUrl>/api/..." and never "/api/api/...".
  const raw = `{{baseUrl}}${entry.path}`;
  const segments = raw.split('/').filter((s) => s !== '');
  return { raw, host: ['{{baseUrl}}'], path: segments.slice(1) };
}

/** Build the header array of a request. */
function buildHeaders(entry) {
  const headers = [{ key: 'Accept', value: 'application/json', disabled: false }];
  if (entry.role !== ROLE.NONE) {
    const tokenVar = TOKEN_VAR[entry.role] || 'memberToken';
    headers.push({
      key: 'Authorization',
      value: `Bearer {{${tokenVar}}}`,
      disabled: false,
      description: `JWT of the ${entry.role} role (collection variable "${tokenVar}").`,
    });
  } else {
    headers.push({
      key: 'Authorization',
      value: '',
      disabled: true,
      description: 'Public endpoint - no Authorization header is sent.',
    });
  }
  if (entry.body && !entry.form) headers.push({ key: 'Content-Type', value: 'application/json', disabled: false });
  return headers;
}

/** Build the body of a request. */
function buildBody(entry) {
  if (entry.form) {
    return {
      mode: 'formdata',
      formdata: Object.entries(entry.form).map(([key, value]) => ({
        key,
        type: String(value).startsWith('@') ? 'file' : 'text',
        value: String(value),
        ...(String(value).startsWith('@') ? { src: String(value).slice(1) } : { contentType: 'application/json' }),
        disabled: false,
      })),
    };
  }
  if (entry.body) {
    return { mode: 'raw', raw: JSON.stringify(entry.body, null, 2), options: { raw: { language: 'json' } } };
  }
  return undefined;
}

/** Build one request item (no assertions - this is a reference, not a test run). */
function buildItem(entry) {
  return {
    name: `${entry.method} ${entry.path}`,
    request: {
      method: entry.method,
      header: buildHeaders(entry),
      body: buildBody(entry),
      url: buildUrl(entry),
      description: [
        entry.desc,
        '',
        `Required role: ${entry.role === ROLE.NONE ? 'public (no authentication)' : entry.role}`,
        `Expected status: ${entry.expect.join(' or ')}`,
      ].join('\n'),
    },
    response: [],
  };
}

/** Group the entries by feature and by section, preserving the catalogue order. */
function group() {
  const features = [];
  for (const entry of all) {
    let feature = features.find((f) => f.name === entry.feature);
    if (!feature) {
      feature = { name: entry.name || entry.feature, sections: [] };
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
      name: 'CalisHealth API Reference',
      _postman_id: 'calishealth-api-reference',
      description:
        'Reference catalogue of every REST endpoint of the CalisHealth backend (SEP490_G9).\n\n' +
        'It contains no assertions, so it is meant to be used as a quick lookup inside the ' +
        'Postman app: search for an endpoint, send it and inspect the payload.\n\n' +
        'How to use:\n' +
        '1. Import this collection and the "CalisHealth Local" environment.\n' +
        '2. Set the environment variable "baseUrl" to the address of the running server ' +
        '(default http://localhost:8080).\n' +
        '3. Sign in through the "Authentication > Login" request and copy the returned "token" ' +
        'into the collection variable "memberToken" (and "adminToken" / "contentToken" for the ' +
        'other roles).\n\n' +
        'For the automated test run use the "CalisHealth Integration Test" collection, and for ' +
        'a quick deployment check the "CalisHealth Smoke Test" collection.',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: features,
    // No collection level auth: every request sets its own Authorization
    // header, otherwise the collection bearer would override it and every
    // request would be sent with the token of the first role.
    variable: collectionVariables,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(collection, null, 2), 'utf8');

  console.log(`Wrote ${OUT_FILE}`);
  features.forEach((f) => {
    const n = f.item.reduce((acc, s) => acc + s.item.length, 0);
    console.log(`  - ${f.name} (${n} requests, ${f.item.length} sections)`);
  });
  console.log(`  requests : ${all.length}`);
}

build();
