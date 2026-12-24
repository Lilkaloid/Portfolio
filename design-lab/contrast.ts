// WCAG 2 contrast checks for the color pairs that really occur on the site.
import { currentValue, byId, resolveColor, type Values } from './settings';

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `top` painted over `bottom` at the given opacity (0 to 1). */
export const blend = (top: string, bottom: string, opacity: number) => {
  const under = channels(bottom);
  return `#${channels(top).map((c, i) => Math.round(c * opacity + under[i] * (1 - opacity)).toString(16).padStart(2, '0')).join('')}`;
};

export interface Warning { pair: string; ratio: number; needed: number }

export function contrastWarnings(values: Values): Warning[] {
  const c = (id: string) => resolveColor(id, values);
  const number = (id: string) => currentValue(byId.get(id)!, values) as number;
  const background = c('background');
  const checks: [string, string, string, number][] = [
    ['Text on background', c('text'), background, 4.5],
    ['Secondary text on background', c('secondaryText'), background, 4.5],
    ['Active button text', c('activeButtonText'), c('activeButton'), 4.5],
    ['Inactive button text', c('buttonText'), c('button'), 4.5],
    ['CTA link text', c('ctaText'), c('cta'), 4.5],
  ];
  if ('card' in values) {
    checks.push(['Text on cards', c('text'), c('card'), 4.5], ['Secondary text on cards', c('secondaryText'), c('card'), 4.5]);
  }
  const opacity = number('gridOpacity') / 100;
  if (opacity > 0) {
    const line = blend(c('grid'), background, opacity);
    checks.push(['Text over grid lines', c('text'), line, 4.5], ['Secondary text over grid lines', c('secondaryText'), line, 4.5]);
  }
  // A button needs a visible edge: either its border or its fill has to stand out.
  const edges = [c('button'), ...(number('buttonBorderWidth') > 0 ? [c('buttonBorder')] : [])];
  const edge = edges.sort((a, b) => contrast(b, background) - contrast(a, background))[0];
  checks.push(['Inactive button edge on background', edge, background, 3], ['Active button on background', c('activeButton'), background, 3]);
  return checks
    .map(([pair, a, b, needed]) => ({ pair, needed, ratio: contrast(a, b) }))
    .filter((w) => w.ratio < w.needed);
}
