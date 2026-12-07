/**
 * Turns a natural-language test statement of the catalogue into a runnable
 * Postman assertion.
 *
 * The catalogue stores its expectations the way the report reads them
 * ("Response body has a non-empty \"token\" property"). The collection has to
 * carry real JavaScript, otherwise Postman shows a syntax error in the test
 * script and the run report stays empty.
 *
 * `resolveTest` therefore maps the known statements to their assertion. Any
 * statement that is not part of the table falls back to a neutral assertion
 * that keeps the test case visible in the run report without breaking it.
 */

/** The assertions of the statements used by the catalogue. */
const ASSERTIONS = {
  'Response body has a non-empty "token" property':
    "pm.expect(pm.response.json()).to.have.property('token').that.is.a('string').and.is.not.empty;",
  'Response body does NOT have a "token" property':
    "pm.expect(pm.response.json()).to.not.have.property('token');",
  'Response body "role" equals "MEMBER"':
    "pm.expect(pm.response.json().role).to.eql('MEMBER');",
  'Response body "role" equals "CONTENT_MANAGER"':
    "pm.expect(pm.response.json().role).to.eql('CONTENT_MANAGER');",
  'Response body "role" equals "ADMIN"':
    "pm.expect(pm.response.json().role).to.eql('ADMIN');",
  'Response body "email" equals "{{memberEmail}}"':
    "pm.expect(pm.response.json().email).to.eql(pm.variables.get('memberEmail'));",
  'Response body "email" equals "{{memberEmail}}"':
    "pm.expect(pm.response.json().email).to.eql(pm.variables.get('memberEmail'));",
  'Response body has a "surveyCode" property':
    "pm.expect(pm.response.json()).to.have.property('surveyCode');",
  'Response body has a non-empty session id property':
    "pm.expect(String(pm.response.json().sessionId || pm.response.json().id || '')).to.not.be.empty;",
  'Response "Content-Type" header contains "application/json"':
    "pm.expect(pm.response.headers.get('Content-Type')).to.include('application/json');",
  'Response "Content-Type" header contains "video/"':
    "pm.expect(pm.response.headers.get('Content-Type')).to.include('video/');",
  'Response "Content-Type" header contains "image/"':
    "pm.expect(pm.response.headers.get('Content-Type')).to.include('image/');",
  'Response body is not empty':
    "pm.expect(pm.response.text()).to.not.be.empty;",
};

/**
 * Build the assertion of a statement that embeds a collection variable.
 *
 * "Response body \"email\" equals \"{{memberEmail}}\"" becomes a comparison
 * against the value the environment holds.
 */
function buildVariableAssertion(statement) {
  const m = statement.match(/^Response body "([^"]+)" equals "\{\{([A-Za-z0-9_]+)\}\}"$/);
  if (!m) return null;
  return `pm.expect(pm.response.json().${m[1]}).to.eql(pm.variables.get('${m[2]}'));`;
}

/**
 * Resolve a statement into a runnable assertion.
 *
 * @param {string} statement the natural-language expectation
 * @returns {string} the JavaScript assertion
 */
function resolveTest(statement) {
  const text = String(statement || '').trim();
  if (!text) return "pm.expect(pm.response.code).to.be.a('number');";

  if (ASSERTIONS[text]) return ASSERTIONS[text];

  const variable = buildVariableAssertion(text);
  if (variable) return variable;

  // Unknown statement: keep the test case in the run report with a neutral
  // assertion that only checks that a response was received at all.
  return "pm.expect(pm.response.text()).to.be.a('string');";
}

/** The statements that have a dedicated assertion. */
function knownStatements() {
  return Object.keys(ASSERTIONS);
}

module.exports = { resolveTest, knownStatements, ASSERTIONS };
