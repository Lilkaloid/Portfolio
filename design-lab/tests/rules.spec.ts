// Settings, JSON, contrast, and keeping the lab out of production. No browser needed.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { contrast, contrastWarnings } from '../contrast';
import { fromJson, normalizeHex, toJson } from '../draft';
import { settings, tokensFor, type Values } from '../settings';

const wrap = (values: unknown, extra = {}) => JSON.stringify({ format: 'portfolio-design-lab', version: 1, values, ...extra });
const everything: Values = Object.fromEntries(
  settings.map((s) => [s.id, s.type === 'color' ? '#123456' : s.type === 'number' ? s.max : s.options.at(-1)!.value]),
);

test.describe('JSON', () => {
  test('a draft with every setting survives export and import', () => {
    expect(fromJson(toJson(everything))).toEqual({ values: everything });
    expect(fromJson(toJson({}))).toEqual({ values: {} });
  });

  test('values equal to the site default are dropped', () => {
    expect(fromJson(wrap({ background: '#FFF', bodySize: 16, text: '#000' }))).toEqual({ values: { text: '#000000' } });
  });

  test('anything invalid is refused as a whole, with a reason', () => {
    const cases: [string, RegExp][] = [
      ['', /Paste/],
      ['{"format": "portfolio', /not valid JSON/],
      ['[]', /not a Design Lab export/],
      ['null', /not a Design Lab export/],
      [JSON.stringify({ values: {} }), /not a Design Lab export/],
      [wrap({}, { version: 2 }), /version 1/],
      [wrap([]), /list of settings/],
      [wrap({ text: '#000000', nope: 1 }), /Unknown setting "nope"/],
      ['{"format":"portfolio-design-lab","version":1,"values":{"__proto__":{"text":"#000"}}}', /Unknown setting "__proto__"/],
      [wrap({ constructor: '#000000' }), /Unknown setting/],
      [wrap({ text: 'red' }), /text: use a HEX/],
      [wrap({ text: '#000000;}body{display:none' }), /text: use a HEX/],
      [wrap({ text: 'url(https://example.com)' }), /text: use a HEX/],
      [wrap({ bodySize: 500 }), /bodySize: use a number from 14 to 22/],
      [wrap({ bodySize: '16' }), /bodySize/],
      [wrap({ bodySize: null }), /bodySize/],
      [wrap({ bodyFont: 'Comic Sans' }), /bodyFont: use one of/],
      [' '.repeat(5) + 'x'.repeat(20_001), /too long/],
    ];
    for (const [text, reason] of cases) {
      const result = fromJson(text);
      expect(result.values, text.slice(0, 80)).toBeUndefined();
      expect(result.errors!.join(' '), text.slice(0, 80)).toMatch(reason);
    }
  });

  test('HEX input', () => {
    expect(['#ABC', 'abc', ' #a1B2c3 '].map(normalizeHex)).toEqual(['#aabbcc', '#aabbcc', '#a1b2c3']);
    expect(['', '#', '#12', '#12345', '#gggggg', 'white'].map(normalizeHex)).toEqual([null, null, null, null, null, null]);
  });
});

test.describe('contrast', () => {
  const pairs = (values: Values) => contrastWarnings(values).map((w) => w.pair);

  test('ratios match WCAG reference values', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  test('the site defaults pass; weak pairs are named', () => {
    expect(pairs({})).toEqual([]);
    expect(pairs({ text: '#aaaaaa' })).toEqual(
      ['Text on background', 'Active button text', 'Inactive button text', 'CTA link text', 'Active button on background']);
    expect(pairs({ card: '#222222' })).toEqual(['Text on cards', 'Secondary text on cards']);
    expect(pairs({ cta: '#1a1a1a' })).toEqual(['CTA link text']);
    expect(pairs({ gridOpacity: 100, grid: '#444444' })).toEqual(['Text over grid lines', 'Secondary text over grid lines']);
    expect(pairs({ gridOpacity: 0, grid: '#444444' })).toEqual([]);
    expect(pairs({ buttonBorderWidth: 0 })).toEqual(['Inactive button edge on background']);
  });
});

test('production has no trace of the lab', () => {
  expect(existsSync('dist/index.html'), 'run `npm run build` first').toBe(true);
  const files = readdirSync('dist', { recursive: true, encoding: 'utf8' });
  expect(files.filter((f) => /lab/i.test(f))).toEqual([]);
  for (const file of files.filter((f) => /\.(html|js|css|json|txt|xml)$/.test(f))) {
    expect(readFileSync(`dist/${file}`, 'utf8'), file).not.toMatch(/design.?lab|designLab|data-lab|--lab-|lab-ripple/i);
  }
  expect(readFileSync('astro.config.mjs', 'utf8')).not.toMatch(/lab/i);
  // The check itself works: the same words are in the private build.
  expect(readFileSync('dist-lab/index.html', 'utf8')).toMatch(/designLab/);
});

test('tokens stay plain values', () => {
  for (const value of Object.values(tokensFor(everything))) expect(value).toMatch(/^[\w\s.,"%#()/-]+$/);
});
