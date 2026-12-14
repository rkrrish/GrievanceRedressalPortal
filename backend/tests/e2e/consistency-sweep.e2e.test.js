/**
 * BE-14 consistency sweep (ADD D-03/D-04).
 *
 * Source code must never use the superseded identifiers:
 *   - `fullName`         → canonical field is `name`
 *   - `canSubmitTickets` → does not exist
 *   - legacy committee codes `ACAD_EXAM`, `GENERAL`, `RAGGING`, `ACCOUNTS`
 *     → `COMM_ACAD`, `COMM_GEN`, `COMM_RAG`, `COMM_ACC`
 *
 * Comments are stripped before matching so an explanatory note such as
 * "`fullName` does not exist" is not a false positive, while a forbidden
 * identifier inside real code (or a string literal) still fails.
 */
const fs = require('fs');
const path = require('path');

const SRC_ROOT = path.join(__dirname, '../../src');
const CANONICAL_COMMITTEE_CODES = new Set([
  'COMM_ACAD',
  'COMM_GEN',
  'COMM_RAG',
  'COMM_ACC',
]);

const FORBIDDEN_IDENTIFIERS = Object.freeze([
  { label: 'fullName', pattern: /\bfullName\b/ },
  { label: 'canSubmitTickets', pattern: /\bcanSubmitTickets\b/ },
  { label: 'ACAD_EXAM (legacy committee code)', pattern: /\bACAD_EXAM\b/ },
  { label: 'GENERAL (legacy committee code)', pattern: /\bGENERAL\b/ },
  { label: 'RAGGING (legacy committee code)', pattern: /\bRAGGING\b/ },
  { label: 'ACCOUNTS (legacy committee code)', pattern: /\bACCOUNTS\b/ },
]);

function listJsFiles(directory, files = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) listJsFiles(entryPath, files);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(entryPath);
  }
  return files;
}

/**
 * Remove `//` and block comments while preserving strings/templates (so a
 * forbidden identifier in a literal is still detected) and line numbers.
 *
 * @param {string} source
 * @returns {string}
 */
function stripComments(source) {
  let output = '';
  let index = 0;
  let state = 'code';

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (state === 'code') {
      if (char === '/' && next === '/') {
        state = 'line';
        output += '  ';
        index += 2;
        continue;
      }
      if (char === '/' && next === '*') {
        state = 'block';
        output += '  ';
        index += 2;
        continue;
      }
      if (char === "'") state = 'single';
      else if (char === '"') state = 'double';
      else if (char === '`') state = 'template';
      output += char;
      index += 1;
      continue;
    }

    if (state === 'line') {
      if (char === '\n') {
        state = 'code';
        output += char;
      } else {
        output += ' ';
      }
      index += 1;
      continue;
    }

    if (state === 'block') {
      if (char === '*' && next === '/') {
        state = 'code';
        output += '  ';
        index += 2;
      } else {
        output += char === '\n' ? '\n' : ' ';
        index += 1;
      }
      continue;
    }

    // String states: keep the content verbatim, honour escapes.
    if (char === '\\') {
      output += char + (next ?? '');
      index += 2;
      continue;
    }

    const closes =
      (state === 'single' && char === "'") ||
      (state === 'double' && char === '"') ||
      (state === 'template' && char === '`');

    if (closes) state = 'code';
    output += char;
    index += 1;
  }

  return output;
}

describe('BE-14 consistency sweep', () => {
  test('AC-3: no backend source uses fullName, canSubmitTickets or a legacy committee code', () => {
    const files = listJsFiles(SRC_ROOT);
    expect(files.length).toBeGreaterThanOrEqual(40);

    const violations = [];

    for (const file of files) {
      const relative = path.relative(SRC_ROOT, file);
      const code = stripComments(fs.readFileSync(file, 'utf8'));

      for (const rule of FORBIDDEN_IDENTIFIERS) {
        if (rule.pattern.test(code)) violations.push(`${relative}: ${rule.label}`);
      }

      const committeeCodes = code.match(/\bCOMM_[A-Z_]+\b/g) || [];
      for (const committeeCode of committeeCodes) {
        if (!CANONICAL_COMMITTEE_CODES.has(committeeCode)) {
          violations.push(`${relative}: unknown committee code ${committeeCode}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
