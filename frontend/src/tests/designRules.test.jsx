/**
 * FE-12 cross-cutting design-rule audit (Design Reference Guide §4.1–4.2).
 *
 * These tests enforce the rules that must hold for every page, independent of
 * any single feature: navigation and table/KPI caps, button targets, destructive
 * spacing, one subtitle per page, focus visibility and token contrast.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { NAV_BY_ROLE, navItemsForRole } from '../constants/nav';
import { ROLES } from '../constants/roles';
import Button from '../components/ui/Button';
import DataTable from '../components/ui/DataTable';
import { KpiCardRow } from '../components/ui/KpiCard';
import kpiStyles from '../components/ui/KpiCard.module.css';
import tokensCss from '../styles/tokens.css?raw';
import globalCss from '../styles/global.css?raw';
import buttonCss from '../components/ui/Button.module.css?raw';

const PAGE_SOURCES = import.meta.glob('../pages/**/*.jsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const COMPONENT_SOURCES = import.meta.glob('../components/**/*.jsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Extract complete JSX opening tags (`<Component ... >`) from source text. */
function openingTags(source) {
  const tags = [];

  for (let index = 0; index < source.length; index += 1) {
    if (source[index] !== '<' || !/[A-Z]/.test(source[index + 1] || '')) continue;

    let depth = 0;
    let quote = null;
    let cursor = index + 1;

    for (; cursor < source.length; cursor += 1) {
      const char = source[cursor];

      if (quote) {
        if (char === quote && source[cursor - 1] !== '\\') quote = null;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') {
        quote = char;
        continue;
      }
      if (char === '{') depth += 1;
      else if (char === '}') depth -= 1;
      else if (char === '>' && depth === 0) break;
    }

    tags.push(source.slice(index, cursor + 1));
    index = cursor;
  }

  return tags;
}

function relative(file) {
  return file.replace(/^\.\.\//, '');
}

function tokenHex(name) {
  const match = tokensCss.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`Token ${name} is missing from styles/tokens.css`);
  return match[1];
}

function relativeLuminance(hex) {
  const channels = hex
    .replace('#', '')
    .match(/../g)
    .map((pair) => parseInt(pair, 16) / 255)
    .map((value) =>
      value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground, background) {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

describe('Design rules (FE-12)', () => {
  it('[AC-1] every role has at most four top-navigation links', () => {
    for (const role of Object.values(ROLES)) {
      expect([role, navItemsForRole(role).length]).toEqual([role, expect.any(Number)]);
      expect(navItemsForRole(role).length).toBeLessThanOrEqual(4);
    }
    expect(Object.keys(NAV_BY_ROLE)).toHaveLength(Object.values(ROLES).length);
  });

  it('[AC-1] KPI rows cap at four cards and warn beyond it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = (count) =>
      Array.from({ length: count }, (_, index) => ({
        key: `kpi-${index}`,
        label: `Metric ${index}`,
        value: index,
      }));

    const four = render(<KpiCardRow items={items(4)} />);
    expect(four.container.querySelectorAll(`.${kpiStyles.card}`)).toHaveLength(4);
    expect(warn).not.toHaveBeenCalled();
    four.unmount();

    render(<KpiCardRow items={items(5)} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('at most 4'));
    warn.mockRestore();
  });

  it('[AC-1] data tables cap at six columns and warn beyond it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const columns = (count) =>
      Array.from({ length: count }, (_, index) => ({
        key: `column-${index}`,
        header: `Column ${index}`,
      }));
    const rows = [{ id: 'row-1' }];

    const six = render(<DataTable columns={columns(6)} rows={rows} />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
    expect(warn).not.toHaveBeenCalled();
    six.unmount();

    render(<DataTable columns={columns(7)} rows={rows} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('at most 6'));
    warn.mockRestore();
  });

  it('[AC-1] primary targets are 44x140 and destructive actions keep 16px separation', () => {
    expect(tokensCss).toMatch(/--button-min-height:\s*44px;/);
    expect(tokensCss).toMatch(/--button-min-width:\s*140px;/);
    expect(tokensCss).toMatch(/--destructive-gap:\s*16px;/);
    expect(buttonCss).toContain('min-height: var(--button-min-height);');
    expect(buttonCss).toContain('min-width: var(--button-min-width);');
    expect(globalCss).toContain('.destructive-spacing');
    expect(globalCss).toContain('margin-inline-start: var(--destructive-gap);');

    // Every destructive control in real UI code is separated from its
    // neighbour. The dev gallery intentionally shows a bare danger variant.
    const violations = [];
    for (const [file, source] of Object.entries({ ...COMPONENT_SOURCES, ...PAGE_SOURCES })) {
      if (file.includes('/dev/')) continue;
      for (const tag of openingTags(source)) {
        if (!/variant=\{?["']danger["']\}?/.test(tag)) continue;
        if (!tag.includes('destructive-spacing')) {
          violations.push(`${relative(file)}: ${tag.replace(/\s+/g, ' ').slice(0, 120)}`);
        }
      }
    }
    expect(violations).toEqual([]);

    render(
      <div>
        <Button>Submit</Button>
        <Button variant="danger" className="destructive-spacing">
          Reopen
        </Button>
      </div>
    );
    expect(screen.getByRole('button', { name: 'Reopen' })).toHaveClass('destructive-spacing');
  });

  it('[AC-1] every page has at most one subtitle and one h1', () => {
    const subtitleViolations = [];
    const headingViolations = [];

    for (const [file, source] of Object.entries(PAGE_SOURCES)) {
      const subtitles =
        (source.match(/page-subtitle/g) || []).length +
        (source.match(/styles\.subtitle/g) || []).length;
      if (subtitles > 1) subtitleViolations.push(`${relative(file)}: ${subtitles} subtitles`);

      const h1Count = (source.match(/<h1\b/g) || []).length;
      if (h1Count > 1) headingViolations.push(`${relative(file)}: ${h1Count} h1 elements`);
    }

    expect(subtitleViolations).toEqual([]);
    expect(headingViolations).toEqual([]);
  });

  it('[AC-4] focus indicator is tokenised and visible', () => {
    expect(tokensCss).toMatch(/--color-focus-ring:\s*#[0-9a-fA-F]{6};/);
    expect(globalCss).toMatch(/:focus-visible\s*{[^}]*outline:\s*2px solid var\(--color-focus-ring\);/s);
    expect(globalCss).toMatch(/:focus-visible\s*{[^}]*outline-offset:\s*2px;/s);

    render(<Button>Focusable</Button>);
    expect(screen.getByRole('button', { name: 'Focusable' })).toBeInTheDocument();
  });

  it('[AC-4] text and control tokens meet WCAG AA contrast', () => {
    const pairs = [
      ['body text on card', '--color-text-primary', '--color-surface-card', 4.5],
      ['muted metadata on card', '--color-text-muted', '--color-surface-card', 4.5],
      ['subtitle on canvas', '--color-text-muted-strong', '--color-canvas-bg', 4.5],
      ['primary button label', '--color-white', '--color-royal-accent', 4.5],
      ['header title', '--color-white', '--color-navy-primary', 4.5],
      ['active sidebar tab', '--color-white', '--color-navy-active', 4.5],
      ['danger button label', '--color-white', '--color-danger', 4.5],
      ['danger alert text', '--color-danger-text', '--color-danger-bg', 4.5],
      ['success alert text', '--color-success-text', '--color-success-bg', 4.5],
      ['info alert text', '--color-info-text', '--color-info-bg', 4.5],
      ['link on card', '--color-royal-accent', '--color-surface-card', 4.5],
      ['focus ring on canvas', '--color-focus-ring', '--color-canvas-bg', 3],
    ];

    const failures = [];
    for (const [label, foregroundToken, backgroundToken, minimum] of pairs) {
      const ratio = contrastRatio(tokenHex(foregroundToken), tokenHex(backgroundToken));
      if (ratio < minimum) failures.push(`${label}: ${ratio.toFixed(2)} < ${minimum}`);
    }

    expect(failures).toEqual([]);
  });
});
