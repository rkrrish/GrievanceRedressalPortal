import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import tokensCss from '../styles/tokens.css?raw';
import globalCss from '../styles/global.css?raw';

const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

describe('Typography (AC-08)', () => {
  it('[AC-08] loads Merriweather and Inter from Google Fonts', () => {
    expect(indexHtml).toContain('fonts.googleapis.com');
    expect(indexHtml).toContain('family=Inter');
    expect(indexHtml).toContain('family=Merriweather');
    expect(indexHtml).toContain('rel="stylesheet"');
  });

  it('[AC-08] maps serif headings and sans body/table/button text to tokens', () => {
    expect(tokensCss).toMatch(/--font-serif:\s*'Merriweather',\s*Georgia,\s*serif;/);
    expect(tokensCss).toMatch(/--font-sans:\s*'Inter',\s*system-ui/);
    expect(tokensCss).toMatch(/--text-button-size:\s*14px;/);

    expect(globalCss).toMatch(/body\s*{[^}]*font-family:\s*var\(--font-sans\);/s);
    expect(globalCss).toMatch(/h1,\s*h2,\s*h3,[^}]*font-family:\s*var\(--font-serif\);/s);
    expect(globalCss).toMatch(
      /button,\s*input,\s*select,\s*textarea\s*{[^}]*font-family:\s*var\(--font-sans\);/s
    );
  });
});
