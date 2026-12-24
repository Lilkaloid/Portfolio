import { contrastWarnings } from './contrast';
import { checkValues, fromJson, normalizeHex, toJson } from './draft';
import effects from './effects.css?raw';
import {
  allTokens, byId, currentValue, settings, tokensFor, withValue,
  type ColorSetting, type Setting, type Value, type Values,
} from './settings';

interface State { values: Values; a: Values | null; b: Values | null }
interface View { width: 'desktop' | 'mobile'; collapsed: boolean }
interface Downloads { save(file: { filename: string; data: string }): Promise<unknown> }

declare global {
  interface Window {
    /** Called by each previewed page before it first paints. */
    designLab?: { attach(page: Window): void };
    claude?: { use?(name: string): Promise<unknown> };
  }
}

const STORAGE_KEY = 'portfolio-design-lab';
const WIDTHS = { desktop: 1440, mobile: 390 };
const MOBILE_HEIGHT = 844;

const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T;
const frame = $<HTMLIFrameElement>('preview');
const status = $('status');
const same = (a: Values | null, b: Values | null) =>
  !!a && !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const { class: className = '', ...rest } = props;
  const el = document.createElement(tag);
  Object.assign(el, rest, { className });
  el.append(...children);
  return el;
}

// --- State, undo and the saved draft ---

let state: State = { values: {}, a: null, b: null };
const view: View = { width: window.innerWidth < 832 ? 'mobile' : 'desktop', collapsed: false };
const past: State[] = [];
const future: State[] = [];
let lastEdit = { id: '', time: 0 };

function restore() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    $('storage-note').textContent = 'This browser blocks storage here, so drafts are lost on reload. Export to keep one.';
  }
  if (!stored) return;
  try {
    const data = JSON.parse(stored);
    const read = (input: unknown) => (input ? (checkValues(input).values ?? null) : null);
    const values = read(data.values);
    if (!values) throw new Error('unreadable draft');
    state = { values, a: read(data.a), b: read(data.b) };
    if (data.view?.width in WIDTHS) view.width = data.view.width;
    view.collapsed = data.view?.collapsed === true;
  } catch {
    status.textContent = 'The saved draft could not be read, so the lab started from the site defaults.';
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, view }));
  } catch {
    // Already explained in the storage note.
  }
}

/** Makes `next` current. Quick edits of one setting (a slider drag) count as one undo step. */
function commit(next: Partial<State>, message = '', editId = '') {
  const now = Date.now();
  const continues = editId !== '' && editId === lastEdit.id && now - lastEdit.time < 800;
  if (!continues) past.push(state);
  lastEdit = { id: editId, time: now };
  future.length = 0;
  state = { ...state, ...next };
  status.textContent = message;
  render();
}

function travel(from: State[], to: State[], message: string) {
  const next = from.pop();
  if (!next) return;
  to.push(state);
  state = next;
  lastEdit = { id: '', time: 0 };
  status.textContent = message;
  render();
}
const undo = () => travel(past, future, 'Undone.');
const redo = () => travel(future, past, 'Redone.');

// --- The preview ---

const attached = new WeakSet<Document>();

function paint() {
  const root = frame.contentDocument?.documentElement;
  if (!root || !attached.has(frame.contentDocument!)) return;
  const tokens = tokensFor(state.values);
  for (const name of allTokens) {
    if (name in tokens) root.style.setProperty(name, tokens[name]);
    else root.style.removeProperty(name);
  }
  root.toggleAttribute('data-lab-ripple', 'ripple' in state.values);
  root.toggleAttribute('data-lab-lift', 'cardLift' in state.values);
}

function attach(page: Window) {
  const doc = page.document;
  if (page !== frame.contentWindow || attached.has(doc)) return;
  attached.add(doc);
  doc.head.append(Object.assign(doc.createElement('style'), { textContent: effects }));
  paint();

  // Links to other sites open in a new tab, so the preview is never lost.
  doc.addEventListener('click', (event) => {
    const link = (event.target as Element).closest?.('a');
    if (link && link.origin !== location.origin) Object.assign(link, { target: '_blank', rel: 'noopener' });
  }, true);

  doc.addEventListener('pointerdown', (event) => {
    const button = (event.target as Element).closest?.<HTMLElement>('.toolbar button');
    if (!button || !('ripple' in state.values)) return;
    const box = button.getBoundingClientRect();
    const ripple = doc.createElement('span');
    ripple.className = 'lab-ripple';
    ripple.style.left = `${event.clientX - box.left - button.clientLeft}px`;
    ripple.style.top = `${event.clientY - box.top - button.clientTop}px`;
    ripple.style.setProperty('--size', `${2 * Math.hypot(box.width, box.height)}px`);
    button.append(ripple);
    page.setTimeout(() => ripple.remove(), state.values.ripple as number);
  });

  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-page]')) {
    if (link.pathname === page.location.pathname) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/** Shows the page at its real width, scaled down if the window is too small for it. */
function fit() {
  const stage = $('stage');
  const style = getComputedStyle(stage);
  const room = {
    width: stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
    height: stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - parseFloat(style.rowGap) - $('scale').offsetHeight,
  };
  if (room.width <= 0 || room.height <= 0) return;
  const width = WIDTHS[view.width];
  const scale = Math.min(1, room.width / width);
  const height = view.width === 'mobile' ? Math.min(MOBILE_HEIGHT, room.height / scale) : room.height / scale;
  Object.assign(frame.style, { width: `${width}px`, height: `${height}px`, transform: `scale(${scale})` });
  Object.assign($('screen').style, { width: `${width * scale}px`, height: `${height * scale}px` });
  $('scale').textContent = `${width} px wide${scale < 1 ? `, shown at ${Math.round(scale * 100)}%` : ''}`;
}

// --- Controls ---

const updaters: ((source: Element | null) => void)[] = [];

function buildControl(s: Setting) {
  const id = `set-${s.id}`;
  const box = make('div', { class: 'control' });
  const reset = make('button', { type: 'button', class: 'back', textContent: 'Reset' });
  reset.setAttribute('aria-label', `Reset ${s.group}: ${s.label}`);
  reset.addEventListener('click', () => commit({ values: withValue(state.values, s.id, undefined) }));
  const set = (value: Value, source: Element) => {
    active = source;
    commit({ values: withValue(state.values, s.id, value) }, '', s.id);
    active = null;
  };
  const row = make('div', { class: 'row' }, reset);
  box.append(make('label', { htmlFor: id, textContent: s.label }), row);
  const show = (update: (value: Value, source: Element | null) => void) =>
    updaters.push((source) => {
      reset.hidden = !(s.id in state.values);
      update(currentValue(s, state.values), source);
    });

  if (s.type === 'color') {
    const picker = make('input', { type: 'color' });
    picker.setAttribute('aria-label', `${s.label} color picker`);
    const hex = make('input', { type: 'text', id, maxLength: 7, spellcheck: false, autocomplete: 'off' });
    const error = make('p', { class: 'errors', id: `${id}-error` });
    error.style.padding = '0';
    hex.setAttribute('aria-describedby', error.id);
    const note = make('p', { class: 'note' });
    row.append(picker, hex);
    box.append(note, error);
    const valid = (ok: boolean) => {
      hex.setAttribute('aria-invalid', String(!ok));
      error.textContent = ok ? '' : 'Use a HEX color such as #1a1a1a.';
    };
    picker.addEventListener('input', () => set(picker.value, picker));
    hex.addEventListener('input', () => {
      const color = normalizeHex(hex.value);
      // Three digits may be the start of six, so wait for the field to be left.
      if (color && hex.value.replace('#', '').trim().length === 6) set(color, hex);
      valid(!!color);
    });
    hex.addEventListener('change', () => {
      const color = normalizeHex(hex.value);
      if (!color) return;
      if (color !== currentValue(s, state.values)) set(color, hex);
      hex.value = color;
    });
    const parent = (s as ColorSetting).follows;
    show((value, source) => {
      picker.value = value as string;
      if (source !== hex) {
        hex.value = value as string;
        valid(true);
      }
      note.textContent = parent && !(s.id in state.values) ? `Same as ${byId.get(parent)!.label.toLowerCase()}` : '';
      note.hidden = !note.textContent;
    });
  } else if (s.type === 'number') {
    const limits = { min: String(s.min), max: String(s.max), step: String(s.step) };
    const range = make('input', { type: 'range', class: 'wide', ...limits });
    range.setAttribute('aria-label', `${s.label} slider`);
    const field = make('input', { type: 'number', id, ...limits });
    row.append(field, ...(s.unit ? [make('span', { textContent: s.unit })] : []));
    box.append(range);
    range.addEventListener('input', () => set(Number(range.value), range));
    field.addEventListener('input', () => {
      const n = field.valueAsNumber;
      const ok = n >= s.min && n <= s.max;
      field.setAttribute('aria-invalid', String(!ok));
      if (ok) set(n, field);
    });
    field.addEventListener('change', () => render()); // drops anything out of range
    show((value, source) => {
      range.value = String(value);
      if (source === field) return;
      field.value = String(value);
      field.setAttribute('aria-invalid', 'false');
    });
  } else {
    const select = make('select', { id }, ...s.options.map((o) => new Option(o.label, o.value)));
    row.append(select);
    select.addEventListener('change', () => set(select.value, select));
    show((value) => (select.value = String(value)));
  }
  if (s.hint) box.append(make('p', { class: 'note', textContent: s.hint }));
  return box;
}

function buildControls() {
  for (const [group, list] of Map.groupBy(settings, (s) => s.group)) {
    const details = make('details', { open: group === 'Colors' }, make('summary', { textContent: group }), ...list.map(buildControl));
    if (group === 'Motion') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const note = make('p', { textContent: 'Your device asks for reduced motion, so these effects stay off for you.' });
      const update = () => (note.hidden = !reduced.matches);
      reduced.addEventListener('change', update);
      update();
      details.append(note);
    }
    $('controls').append(details);
  }
  for (const slot of ['a', 'b'] as const) {
    const name = slot.toUpperCase();
    const text = make('span', { class: 'note' });
    const store = make('button', { type: 'button', textContent: `Save as ${name}` });
    const load = make('button', { type: 'button', textContent: `Show ${name}` });
    store.addEventListener('click', () => commit({ [slot]: state.values }, `Saved the current draft as ${name}.`));
    load.addEventListener('click', () => commit({ values: state[slot]! }, `Showing ${name}.`));
    $('slots').append(store, text, load);
    updaters.push(() => {
      const shown = same(state[slot], state.values);
      load.disabled = !state[slot];
      load.setAttribute('aria-pressed', String(shown));
      text.textContent = !state[slot] ? 'Empty' : shown ? 'Showing now' : 'Saved';
    });
  }
}

function renderContrast() {
  const warnings = contrastWarnings(state.values);
  const box = $('contrast');
  const title = warnings.length ? `Contrast: ${warnings.length} to fix` : 'Contrast: no problems found';
  box.replaceChildren(make('strong', { textContent: title }));
  if (warnings.length) {
    box.append(make('ul', {}, ...warnings.map((w) =>
      make('li', { textContent: `${w.pair}: ${(Math.floor(w.ratio * 10) / 10).toFixed(1)}, needs ${w.needed}` }))));
  }
}

let active: Element | null = null;

function render() {
  for (const update of updaters) update(active);
  paint();
  renderContrast();
  $('undo').disabled = past.length === 0;
  $('redo').disabled = future.length === 0;
  $('reset').disabled = Object.keys(state.values).length === 0;
  $<HTMLTextAreaElement>('export').value = toJson(state.values);
  save();
}

function renderView() {
  document.body.classList.toggle('collapsed', view.collapsed);
  $('toggle-panel').textContent = view.collapsed ? 'Show controls' : 'Hide controls';
  $('toggle-panel').setAttribute('aria-expanded', String(!view.collapsed));
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-width]')) {
    b.setAttribute('aria-pressed', String(b.dataset.width === view.width));
  }
  fit();
  save();
}

// --- Export and import ---

async function copyExport() {
  const box = $<HTMLTextAreaElement>('export');
  try {
    await navigator.clipboard.writeText(box.value);
    status.textContent = 'Copied.';
  } catch {
    box.focus();
    box.select();
    status.textContent = 'Copying is blocked here. The text is selected: press Ctrl+C, or Cmd+C on a Mac.';
  }
}

async function download() {
  const filename = 'portfolio-design.json';
  const data = $<HTMLTextAreaElement>('export').value;
  if (window.claude?.use) {
    // Inside a claude.ai page, only its own download service works.
    try {
      const service = (await window.claude.use('downloads')) as Downloads | null;
      if (!service) throw new Error('unavailable');
      await service.save({ filename, data });
      status.textContent = 'Saved.';
    } catch {
      status.textContent = 'The download did not go through. Use Copy instead.';
    }
    return;
  }
  const link = make('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function importText(text: string) {
  const { values, errors } = fromJson(text);
  $('import-errors').replaceChildren(...(errors ?? []).slice(0, 8).map((e) => make('li', { textContent: e })));
  if (values) commit({ values }, 'Imported. Undo brings back the previous draft.');
  else status.textContent = 'Nothing was imported.';
}

// --- Start ---

restore();
buildControls();
render();
renderView();

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-width]')) {
  button.addEventListener('click', () => {
    view.width = button.dataset.width as View['width'];
    renderView();
  });
}
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-page]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    frame.contentWindow!.location.href = link.href;
  });
}
$('toggle-panel').addEventListener('click', () => {
  view.collapsed = !view.collapsed;
  renderView();
});
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('reset').addEventListener('click', () => commit({ values: {} }, 'Back to the site defaults. A and B are kept.'));
$('copy').addEventListener('click', copyExport);
$('download').addEventListener('click', download);
$('apply').addEventListener('click', () => importText($<HTMLTextAreaElement>('import').value));
$<HTMLInputElement>('file').addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) importText(await file.text());
  input.value = ''; // so the same file can be chosen again
});
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
  // Text fields keep their own undo.
  if ((event.target as Element).matches('textarea, input[type=text], input[type=number]')) return;
  event.preventDefault();
  if (event.shiftKey) redo();
  else undo();
});
new ResizeObserver(fit).observe($('stage'));

window.designLab = { attach };
frame.addEventListener('load', () => {
  try {
    attach(frame.contentWindow!);
  } catch {
    status.textContent = 'The preview left the site. Choose a page above to go back.';
  }
});
frame.src = frame.dataset.src!;
