// Every setting the lab can change, and the CSS tokens in src/styles/global.css it
// maps to. Defaults must match that file; tests/lab.spec.ts checks that they do.

export type Value = string | number;
/** Only settings that differ from the site's defaults. */
export type Values = Record<string, Value>;

interface Common {
  id: string;
  group: string;
  label: string;
  hint?: string;
  css: (value: never) => Record<string, string>;
}
export interface ColorSetting extends Common {
  type: 'color';
  default?: string;
  /** Uses this other color until it gets one of its own. */
  follows?: string;
  css: (value: string) => Record<string, string>;
}
export interface NumberSetting extends Common {
  type: 'number';
  default: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  css: (value: number) => Record<string, string>;
}
export interface ChoiceSetting extends Common {
  type: 'choice';
  default: string;
  options: { value: string; label: string }[];
  css: (value: string) => Record<string, string>;
}
export type Setting = ColorSetting | NumberSetting | ChoiceSetting;

const color = (id: string, label: string, token: string, from: { default: string } | { follows: string }): ColorSetting => ({
  type: 'color', group: 'Colors', id, label, ...from, css: (v) => ({ [token]: v }),
});
const number = (
  group: string, id: string, label: string,
  [min, max, step, initial]: [number, number, number, number],
  unit: string, css: NumberSetting['css'], hint?: string,
): NumberSetting => ({ type: 'number', group, id, label, min, max, step, default: initial, unit, css, hint });

const round = (n: number) => String(Number(n.toFixed(6)));
const rem = (token: string) => (px: number) => ({ [token]: `${round(px / 16)}rem` });
const unit = (token: string, suffix: string) => (n: number) => ({ [token]: round(n) + suffix });

// Fonts already on the visitor's device: nothing to download, in the lab or on the site.
const stacks: Record<string, string> = {
  system: 'system-ui, sans-serif',
  helvetica: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
  trebuchet: '"Trebuchet MS", "Gill Sans", sans-serif',
  georgia: 'Georgia, "Times New Roman", serif',
  palatino: '"Palatino Linotype", Palatino, "Book Antiqua", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
};
const fonts = [
  { value: 'system', label: 'System sans' },
  { value: 'helvetica', label: 'Helvetica / Arial' },
  { value: 'verdana', label: 'Verdana' },
  { value: 'trebuchet', label: 'Trebuchet' },
  { value: 'georgia', label: 'Georgia (serif)' },
  { value: 'palatino', label: 'Palatino (serif)' },
  { value: 'mono', label: 'Monospace' },
];

export const settings: Setting[] = [
  color('background', 'Background', '--surface', { default: '#ffffff' }),
  color('text', 'Text', '--text', { default: '#1a1a1a' }),
  color('secondaryText', 'Secondary text', '--muted', { default: '#595959' }),
  color('line', 'Lines and borders', '--line', { default: '#d0d0d0' }),
  color('card', 'Cards', '--card-bg', { follows: 'background' }),
  color('grid', 'Grid texture', '--texture-color', { follows: 'line' }),
  color('activeButton', 'Active button', '--button-active-bg', { follows: 'text' }),
  color('activeButtonText', 'Active button text', '--button-active-text', { follows: 'background' }),
  color('button', 'Inactive button', '--button-bg', { follows: 'background' }),
  color('buttonText', 'Inactive button text', '--button-text', { follows: 'text' }),
  color('buttonBorder', 'Inactive button border', '--button-border', { follows: 'secondaryText' }),
  color('cta', 'CTA links', '--cta-bg', { follows: 'background' }),
  color('ctaText', 'CTA link text', '--cta-text', { follows: 'text' }),

  { type: 'choice', group: 'Headings', id: 'headingFont', label: 'Font', default: 'same',
    options: [{ value: 'same', label: 'Same as body' }, ...fonts],
    css: (v) => ({ '--font-heading': v === 'same' ? 'var(--font-body)' : stacks[v] }) },
  number('Headings', 'headingSize', 'Size', [18, 72, 1, 28], 'px', (px) => ({ '--heading-scale': round(px / 28) }), 'Size of a project title. Other headings scale with it.'),
  number('Headings', 'mobileHeadingScale', 'Size on small screens', [60, 120, 5, 100], '%', (n) => ({ '--mobile-heading-scale': round(n / 100) }), 'Applies to the one-column layout.'),
  number('Headings', 'headingWeight', 'Weight', [300, 900, 100, 700], '', (n) => ({ '--heading-weight': String(n), '--title-weight': String(n) }), 'Your name and role are a step lighter (600) until you change this. Some fonts only have regular and bold.'),
  number('Headings', 'headingLineHeight', 'Line height', [0.9, 1.8, 0.05, 1.3], '', unit('--heading-leading', '')),
  number('Headings', 'headingTracking', 'Letter spacing', [-0.06, 0.2, 0.005, 0], 'em', unit('--heading-tracking', 'em')),

  { type: 'choice', group: 'Body text', id: 'bodyFont', label: 'Font', default: 'system', options: fonts,
    css: (v) => ({ '--font-body': stacks[v] }) },
  number('Body text', 'bodySize', 'Size', [14, 22, 0.5, 16], 'px', rem('--body-size')),
  number('Body text', 'bodyWeight', 'Weight', [300, 700, 100, 400], '', unit('--body-weight', '')),
  number('Body text', 'bodyLineHeight', 'Line height', [1.2, 2, 0.05, 1.5], '', unit('--body-leading', '')),
  number('Body text', 'bodyTracking', 'Letter spacing', [-0.03, 0.1, 0.005, 0], 'em', unit('--body-tracking', 'em')),

  number('Layout', 'maxWidth', 'Maximum width', [720, 1440, 8, 1152], 'px', rem('--max-width')),
  number('Layout', 'sectionPadding', 'Section padding', [0, 128, 4, 32], 'px', rem('--section-padding')),
  number('Layout', 'columnGap', 'Gap between columns', [0, 64, 2, 24], 'px', rem('--gap')),
  number('Layout', 'rowGap', 'Gap between rows', [0, 96, 2, 32], 'px', rem('--row-gap')),

  number('Borders and corners', 'lineWidth', 'Dividing lines', [0, 4, 1, 1], 'px', unit('--line-width', 'px')),
  number('Borders and corners', 'cardPadding', 'Card padding', [0, 40, 2, 0], 'px', unit('--card-padding', 'px')),
  number('Borders and corners', 'cardBorder', 'Card border', [0, 6, 1, 0], 'px', unit('--card-border-width', 'px')),
  number('Borders and corners', 'cardRadius', 'Card and media corners', [0, 32, 1, 0], 'px', unit('--card-radius', 'px')),
  number('Borders and corners', 'buttonBorderWidth', 'Button border', [0, 4, 1, 1], 'px', unit('--button-border-width', 'px')),
  number('Borders and corners', 'buttonRadius', 'Button corners', [0, 32, 1, 4], 'px', rem('--button-radius')),
  { type: 'choice', group: 'Borders and corners', id: 'ctaStyle', label: 'CTA links look like', default: 'link',
    options: [{ value: 'link', label: 'Underlined links' }, { value: 'button', label: 'Buttons' }],
    css: (v) => v === 'button'
      ? { '--cta-padding': '0.625rem 1rem', '--cta-display': 'inline-block', '--cta-underline': 'none' }
      : { '--cta-padding': '0px', '--cta-display': 'inline', '--cta-underline': 'underline' } },

  number('Grid texture', 'gridOpacity', 'Opacity', [0, 100, 1, 0], '%', unit('--texture-opacity', '%'), '0% turns it off. Its color is under Colors.'),
  number('Grid texture', 'gridSize', 'Square size', [8, 96, 2, 24], 'px', rem('--texture-size')),

  number('Motion', 'previewFade', 'Video preview fade', [0, 800, 50, 0], 'ms', unit('--preview-fade', 'ms')),
  number('Motion', 'buttonFade', 'Button color fade', [0, 600, 50, 0], 'ms', unit('--button-fade', 'ms')),
  number('Motion', 'ripple', 'Button press ripple', [0, 1000, 50, 0], 'ms', unit('--lab-ripple', 'ms'), 'Lab prototype: not in the site code yet.'),
  number('Motion', 'cardLift', 'Card lift on hover', [0, 12, 1, 0], 'px', unit('--lab-lift', 'px'), 'Lab prototype: not in the site code yet.'),
];

export const byId = new Map(settings.map((s) => [s.id, s]));

/** The color in use, following links to other colors. */
export function resolveColor(id: string, values: Values): string {
  const setting = byId.get(id) as ColorSetting;
  return (values[id] as string) ?? (setting.follows ? resolveColor(setting.follows, values) : setting.default!);
}

/** The value a control should show. */
export const currentValue = (s: Setting, values: Values): Value =>
  s.type === 'color' ? resolveColor(s.id, values) : (values[s.id] ?? s.default);

/** Copy of `values` with one setting changed. `undefined` puts it back to the default. */
export function withValue(values: Values, id: string, value: Value | undefined): Values {
  const next = { ...values };
  if (value === undefined || value === byId.get(id)!.default) delete next[id];
  else next[id] = value;
  return next;
}

export const cssFor = (s: Setting, value: Value) => s.css(value as never);

/** Tokens to set for a draft. Anything not listed keeps the site's own value. */
export const tokensFor = (values: Values): Record<string, string> =>
  Object.assign({}, ...settings.filter((s) => s.id in values).map((s) => cssFor(s, values[s.id])));

/** Every token the lab may touch. */
export const allTokens = [
  ...new Set(settings.flatMap((s) => Object.keys(cssFor(s, s.type === 'color' ? '#000000' : s.default)))),
];
