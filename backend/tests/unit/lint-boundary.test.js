const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');

const ROOT = path.resolve(__dirname, '../..');
const MODULE_DIR = path.join(ROOT, 'src/modules/tickets');
const FIXTURE_SERVICE = path.join(MODULE_DIR, '__lint_boundary_fixture.service.js');
const MODULE_INDEX = path.join(MODULE_DIR, 'index.js');

let createdModuleDir = false;
const createdFiles = [];

function ensureFixtureFiles() {
  if (!fs.existsSync(MODULE_DIR)) {
    fs.mkdirSync(MODULE_DIR, { recursive: true });
    createdModuleDir = true;
  }
  if (!fs.existsSync(FIXTURE_SERVICE)) {
    fs.writeFileSync(FIXTURE_SERVICE, 'module.exports = { fixture: true };\n');
    createdFiles.push(FIXTURE_SERVICE);
  }
  if (!fs.existsSync(MODULE_INDEX)) {
    fs.writeFileSync(MODULE_INDEX, 'module.exports = {};\n');
    createdFiles.push(MODULE_INDEX);
  }
}

function removeFixtures() {
  for (const file of createdFiles) {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      // best-effort cleanup
    }
  }
  if (createdModuleDir) {
    try {
      fs.rmSync(MODULE_DIR, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }
  }
}

async function lint(code, relativeFilePath) {
  const eslint = new ESLint({ cwd: ROOT });
  const [result] = await eslint.lintText(code, {
    filePath: path.join(ROOT, relativeFilePath),
  });
  return result.messages;
}

describe('BE-00 ESLint module-boundary rule', () => {
  beforeAll(ensureFixtureFiles);
  afterAll(removeFixtures);

  test('AC-7: importing modules/x/x.service.js from outside module x fails lint', async () => {
    const messages = await lint(
      "const service = require('../../modules/tickets/__lint_boundary_fixture.service');\nmodule.exports = service;\n",
      'src/routes/v1/lint-fixture.js'
    );

    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: 'import/no-restricted-paths',
          severity: 2,
        }),
      ])
    );
  });

  test('AC-7: importing modules/x/index.js from outside module x is allowed', async () => {
    const messages = await lint(
      "const tickets = require('../../modules/tickets/index.js');\nmodule.exports = tickets;\n",
      'src/routes/v1/lint-fixture.js'
    );

    expect(messages.filter((message) => message.ruleId === 'import/no-restricted-paths')).toEqual(
      []
    );
  });

  test('AC-7: modules may not import the routes layer', async () => {
    const messages = await lint(
      "const routes = require('../../routes/v1/index');\nmodule.exports = routes;\n",
      'src/modules/tickets/lint-route-importer.js'
    );

    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ruleId: 'import/no-restricted-paths', severity: 2 }),
      ])
    );
  });
});
