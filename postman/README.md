# CalisHealth Integration Test — Postman artefacts

Everything in this folder is **generated** from a single source of truth: the
endpoint catalogue in `postman/catalog/`. The three Postman collections are
therefore always in sync with each other and with the backend.

```
postman/
├── catalog/                     # one entry per REST endpoint
│   ├── _helpers.js              # catalogue entry factory + shared pre-conditions
│   ├── _ui.js                   # screen / field / button specification
│   ├── _detail.js               # expands an entry into the detailed test steps
│   ├── 01-authentication.js
│   ├── 02-onboarding-survey.js
│   ├── 03-dashboard-routine.js
│   ├── 04-tracking-progress.js
│   ├── 05-pose-ai-support.js
│   ├── 06-library.js
│   ├── 07-admin.js
│   └── 08-content-management.js
├── assertions.js                # natural-language expectation -> runnable assertion
├── build-collection.js          # catalogue -> "CalisHealth Integration Test"
├── build-smoke-collection.js    # -> "CalisHealth Smoke Test" (quick deployment check)
├── build-reference-collection.js# -> "CalisHealth API Reference" (endpoint lookup)
├── check-coverage.js            # verifies that every backend endpoint is covered
├── validate-artefacts.js        # checks that every JSON file matches the v2.1 schema
├── collections/
│   ├── CalisHealth Integration Test.postman_collection.json
│   ├── CalisHealth Smoke Test.postman_collection.json
│   └── CalisHealth API Reference.postman_collection.json
└── environments/
    └── CalisHealth Local.postman_environment.json
```

## The three collections

| Collection | Requests | What it is for |
|---|---|---|
| **CalisHealth Smoke Test** | 22 | Quick check that a deployment is alive: the server answers, the database is reachable and the three roles can sign in. Use it right after a deploy. |
| **CalisHealth Integration Test** | 333 | The full integration test run. Every request carries its own `pm.test` assertions, so the Postman runner report shows exactly which behaviour each test case establishes. |
| **CalisHealth API Reference** | 333 | The same endpoints without assertions — a lookup table to search an endpoint, send it and inspect the payload. |

## Importing into the Postman app

1. Open Postman → **Import** → select the files of `postman/collections/` and
   `postman/environments/`.
2. Pick the **CalisHealth Local** environment and set `baseUrl` to your server
   (default `http://localhost:8080`).
3. Run the collection with **Runner → Run**.

The `Login` requests store their JWT automatically in the collection variable
that belongs to the role (`memberToken`, `adminToken`, `contentToken`), so no
token has to be copied by hand. When you run only a single folder, run the
**Authentication → Login** folder first.

The path placeholders (`{sessionId}`, `{id}`, …) are resolved automatically as
well: the collection looks the id up on the server before it sends the request,
so the tester never has to look an id up in the database.

## The demo accounts

The environment file ships with the accounts that the Flyway migrations seed
into the database. All of them use the password `Test@123`:

| Variable | Account | Role |
|---|---|---|
| `memberEmail` | `demo.member@calishealth.com` | MEMBER |
| `adminEmail` | `admin@calishealth.com` | ADMIN |
| `contentEmail` | `contentmanager@calishealth.com` | CONTENT_MANAGER |

## Regenerating

```bash
node postman/check-coverage.js      # every backend endpoint must be covered
node postman/build-collection.js
node postman/build-smoke-collection.js
node postman/build-reference-collection.js
node postman/validate-artefacts.js
```

## How the assertions are written

The catalogue stores its expectations the way the report reads them ("Response
body has a non-empty \"token\" property"). `postman/assertions.js` maps those
statements to real JavaScript, so the test scripts of the collection run
without a syntax error and the run report shows the actual result of every
test case.

## How the test steps are written

The catalogue stores each endpoint compactly. `catalog/_ui.js` binds every
section to the screen of the React client that exercises it (screen name, field
labels and button labels taken from the English translation keys of
`client/src/i18n/locales/en/*.js`). `catalog/_detail.js` then expands the entry
into the steps and the expected results that the collection description shows.

## Catalogue entry shape

```js
E('auth-login', 'POST', '/api/auth/login', {
  feature: 'Authentication',
  section: 'Login',
  desc: 'Login successfully with valid email and password of a verified member',
  proc: ['Run request "POST /api/auth/login" ...'],
  exp: ['HTTP 200 OK is returned', 'Response body contains "token"'],
  pre: PRE_GUEST,
  role: ROLE.NONE,
  body: { email: '{{memberEmail}}', password: '{{memberPassword}}' },
  expect: [200],
});
```

## Coverage

333 requests covering **all 206 REST endpoints** of the backend (public,
member, content-manager and admin areas), organised in the same 8 feature
sheets. The endpoint list is extracted from the Spring Boot controllers by
`postman/check-coverage.js`, so the coverage is verified against the running
code and not against a hand-written list.
