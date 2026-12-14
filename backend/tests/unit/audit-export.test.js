/**
 * BE-13 — audit CSV/export helpers (ADD D-21).
 *
 * Pure unit tests: RFC-4180 quoting, formula-injection guard, BOM and the
 * `audit-logs-<YYYYMMDD-HHmm>.<format>` filename.
 */
const {
  EXPORT_COLUMNS,
  escapeCsvCell,
  exportFilename,
  toCsv,
} = require('../../src/modules/audit/audit.csv');

describe('BE-13 audit CSV helpers (D-21)', () => {
  test('AC-2: RFC-4180 quoting doubles quotes and wraps separators/newlines', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('he said "hi"')).toBe('"he said ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
    expect(escapeCsvCell({ a: 1 })).toBe('"{""a"":1}"');
  });

  test('AC-2: formula-injection prefixes are applied before quoting', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(escapeCsvCell('+cmd')).toBe("'+cmd");
    expect(escapeCsvCell('-1+1')).toBe("'-1+1");
    expect(escapeCsvCell('@import')).toBe("'@import");
    expect(escapeCsvCell('\tTab')).toBe("'\tTab");

    // Prefix first, then RFC-4180 quoting for the embedded quotes.
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe(
      '"\'=HYPERLINK(""http://evil"")"'
    );
  });

  test('AC-2: toCsv starts with a UTF-8 BOM and a header row', () => {
    const csv = toCsv([
      {
        id: 'log-1',
        createdAt: '2026-01-01T00:00:00.000Z',
        action: 'USER_UPDATED',
        actorRole: 'ADMIN',
        actor: { id: 'user-1', name: 'Admin User', role: 'ADMIN' },
        targetType: 'USER',
        targetId: 'target-1',
        beforeState: { role: 'STUDENT' },
        afterState: null,
        metadata: null,
        ipAddress: null,
      },
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);

    const [header, row] = csv.slice(1).trimEnd().split('\r\n');
    expect(header).toBe(EXPORT_COLUMNS.join(','));
    expect(row).toContain('user-1,Admin User');
    expect(row).toContain('"{""role"":""STUDENT""}"');
  });

  test('AC-2: export filename is audit-logs-<YYYYMMDD-HHmm>.<format> in UTC', () => {
    expect(exportFilename(new Date('2026-12-14T15:30:00.000Z'), 'csv')).toBe(
      'audit-logs-20261214-1530.csv'
    );
    expect(exportFilename(new Date('2026-01-02T03:04:00.000Z'), 'json')).toBe(
      'audit-logs-20260102-0304.json'
    );
  });
});
