/**
 * ESLint configuration (BE-00).
 *
 * The import boundary is enforced with eslint-plugin-import's
 * `import/no-restricted-paths` (ADD D-10):
 *   - files outside `src/modules/<m>/` may import a module only via
 *     `src/modules/<m>/index.js`;
 *   - modules may never import `src/routes/`.
 *
 * Zones are generated from the planned module list plus any module directory
 * that already exists, so later tickets can add modules without editing this
 * file for the common case.
 */
const fs = require('fs');
const path = require('path');

const PLANNED_MODULES = [
  'audit',
  'users',
  'auth',
  'catalog',
  'tickets',
  'conversations',
  'reporting',
];

let discovered = [];
try {
  discovered = fs
    .readdirSync(path.join(__dirname, 'src/modules'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
} catch {
  // src/modules does not exist yet — the planned list still drives the zones.
}

const moduleNames = [...new Set([...PLANNED_MODULES, ...discovered])];

const OUTSIDE_TARGETS = [
  './src/config',
  './src/constants',
  './src/middlewares',
  './src/shared',
  './src/routes',
  './src/scripts',
  './src/app.js',
  './src/server.js',
];

const zones = [];
for (const moduleName of moduleNames) {
  zones.push({
    target: [
      ...OUTSIDE_TARGETS,
      ...moduleNames
        .filter((other) => other !== moduleName)
        .map((other) => `./src/modules/${other}`),
    ],
    from: `./src/modules/${moduleName}`,
    except: ['./index.js'],
    message: `Import modules/${moduleName} only through modules/${moduleName}/index.js (ADD D-10).`,
  });
}

// Modules must not import route wiring.
zones.push({
  target: './src/modules',
  from: './src/routes',
  message: 'Backend modules must not import src/routes/ (ADD D-10).',
});

module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
    jest: true,
  },
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'script',
  },
  plugins: ['import'],
  extends: ['eslint:recommended', 'prettier'],
  settings: {
    'import/resolver': {
      node: {
        extensions: ['.js'],
      },
    },
  },
  ignorePatterns: ['node_modules/', 'coverage/', 'uploads/', 'dist/'],
  rules: {
    'no-console': 'off',
    'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    eqeqeq: ['error', 'smart'],
    'prefer-const': 'error',
    'import/order': 'off',
    'import/no-restricted-paths': ['error', { zones }],
  },
  overrides: [
    {
      files: ['tests/**/*.js'],
      env: { jest: true },
      rules: {
        // Tests intentionally require source modules and use dynamic strings.
        'import/no-restricted-paths': 'off',
      },
    },
  ],
};
