import { describe, expect, it } from 'vitest';
import tokensCss from '../styles/tokens.css?raw';

const PALETTE = {
  '--color-navy-primary': '#163269',
  '--color-navy-dark': '#0F234A',
  '--color-navy-active': '#1E438A',
  '--color-crimson-accent': '#D92B2B',
  '--color-royal-accent': '#2557D6',
  '--color-canvas-bg': '#E8EDF3',
  '--color-surface-card': '#FFFFFF',
  '--color-surface-callout': '#F4F6F9',
  '--color-text-primary': '#1E293B',
  '--color-text-muted': '#64748B',
};

const TYPOGRAPHY_TOKENS = [
  '--font-serif',
  '--font-sans',
  '--text-portal-title-size',
  '--text-portal-title-weight',
  '--text-portal-title-line-height',
  '--text-page-title-size',
  '--text-page-title-weight',
  '--text-page-title-line-height',
  '--text-card-title-size',
  '--text-card-title-weight',
  '--text-card-title-line-height',
  '--text-subtitle-size',
  '--text-subtitle-weight',
  '--text-subtitle-line-height',
  '--text-body-size',
  '--text-body-weight',
  '--text-body-line-height',
  '--text-button-size',
  '--text-button-weight',
  '--text-button-line-height',
  '--text-input-size',
  '--text-input-weight',
  '--text-input-line-height',
];

const LAYOUT_TOKENS = [
  '--header-height',
  '--nav-height',
  '--accent-bar-height',
  '--callout-border-width',
  '--radius-card',
  '--shadow-card',
  '--dot-grid-size',
  '--dot-grid-dot-size',
  '--button-min-height',
  '--button-min-width',
  '--input-height',
  '--destructive-gap',
];

// Raw contents of every source file, so the hex-colour guard covers JSX/CSS too.
const SRC_FILES = import.meta.glob('../**/*.{js,jsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('Design tokens (AC-01)', () => {
  it('[AC-01] defines every §4.1.1 colour as a CSS variable', () => {
    for (const [name, value] of Object.entries(PALETTE)) {
      expect(tokensCss, name).toMatch(new RegExp(`${name}:\\s*${value}\\s*;`, 'i'));
    }
  });

  it('[AC-01] defines typography and layout measurements from §4.1–4.3', () => {
    for (const token of [...TYPOGRAPHY_TOKENS, ...LAYOUT_TOKENS]) {
      expect(tokensCss, token).toContain(`${token}:`);
    }

    expect(tokensCss).toMatch(/--header-height:\s*64px;/);
    expect(tokensCss).toMatch(/--nav-height:\s*44px;/);
    expect(tokensCss).toMatch(/--text-page-title-size:\s*32px;/);
    expect(tokensCss).toMatch(/--text-card-title-size:\s*18px;/);
    expect(tokensCss).toMatch(/--button-min-height:\s*44px;/);
    expect(tokensCss).toMatch(/--button-min-width:\s*140px;/);
    expect(tokensCss).toMatch(/--dot-grid-size:\s*20px;/);
    expect(tokensCss).toMatch(/--radius-card:\s*10px;/);
  });

  it('[AC-01] keeps every hex colour inside styles/tokens.css', () => {
    const hexColour = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;

    for (const [file, source] of Object.entries(SRC_FILES)) {
      const isTokenFile = file.includes('styles/tokens.css');
      const isTestFile = file.includes('.test.') || file.endsWith('setup.js');
      if (isTokenFile || isTestFile) continue;
      expect(source, `Raw hex colour found in ${file}`).not.toMatch(hexColour);
    }
  });
});
