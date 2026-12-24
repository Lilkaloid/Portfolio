// Reading and writing drafts as JSON. Nothing is accepted unless all of it is valid.
import { byId, withValue, type Values } from './settings';

const FORMAT = 'portfolio-design-lab';
const VERSION = 1;
const MAX_LENGTH = 20_000;

export type Result = { values: Values; errors?: undefined } | { values?: undefined; errors: string[] };

export const toJson = (values: Values) => JSON.stringify({ format: FORMAT, version: VERSION, values }, null, 2);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** "#abc", "abc" and "#AABBCC" become "#aabbcc". Null if it is not a HEX color. */
export function normalizeHex(text: string): string | null {
  const hex = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[\da-f]{6}$/.test(hex)) return `#${hex}`;
  return /^[\da-f]{3}$/.test(hex) ? `#${[...hex].map((c) => c + c).join('')}` : null;
}

export function checkValues(input: unknown): Result {
  if (!isObject(input)) return { errors: ['"values" must be a list of settings.'] };
  const errors: string[] = [];
  let values: Values = {};
  for (const [id, value] of Object.entries(input)) {
    const setting = byId.get(id);
    if (!setting) {
      errors.push(`Unknown setting "${id.slice(0, 40)}".`);
    } else if (setting.type === 'color') {
      const hex = typeof value === 'string' && value.startsWith('#') ? normalizeHex(value) : null;
      if (hex) values = withValue(values, id, hex);
      else errors.push(`${id}: use a HEX color such as "#1a1a1a".`);
    } else if (setting.type === 'number') {
      const { min, max } = setting;
      if (typeof value === 'number' && value >= min && value <= max) values = withValue(values, id, value);
      else errors.push(`${id}: use a number from ${min} to ${max}.`);
    } else if (setting.options.some((o) => o.value === value)) {
      values = withValue(values, id, value as string);
    } else {
      errors.push(`${id}: use one of ${setting.options.map((o) => o.value).join(', ')}.`);
    }
  }
  return errors.length ? { errors } : { values };
}

export function fromJson(text: string): Result {
  if (!text.trim()) return { errors: ['Paste the settings first.'] };
  if (text.length > MAX_LENGTH) return { errors: ['This is too long to be a design draft.'] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { errors: ['This is not valid JSON. Check that all of it was copied.'] };
  }
  if (!isObject(data) || data.format !== FORMAT) return { errors: ['This is not a Design Lab export.'] };
  if (data.version !== VERSION) return { errors: [`This lab reads version ${VERSION} exports only.`] };
  return checkValues(data.values);
}
