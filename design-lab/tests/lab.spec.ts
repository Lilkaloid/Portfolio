import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { allTokens, settings, tokensFor, type Values } from '../settings';

const site = (page: Page) => page.frameLocator('#preview');
const control = (page: Page, id: string) => page.locator(`#set-${id}`);
const style = (page: Page, selector: string, property: string) =>
  site(page).locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const draft = async (page: Page): Promise<Values> => JSON.parse(await page.locator('#export').inputValue()).values;
const importJson = async (page: Page, values: Values) => {
  await page.locator('#import').fill(JSON.stringify({ format: 'portfolio-design-lab', version: 1, values }));
  await page.locator('#apply').click();
};
/** Opens the lab with every group unfolded. */
async function open(page: Page) {
  await page.goto('./design-lab/');
  await expect(site(page).locator('main')).toBeVisible();
  await page.locator('details').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')));
}

test('the lab knows the real defaults of the site', async ({ page }) => {
  await page.goto('./');
  // Setting every token to the lab's default must not change a single computed value.
  const read = () => page.evaluate(() =>
    [...document.querySelectorAll('body, body *')].map((el) => {
      const s = getComputedStyle(el);
      return [...s].filter((p) => !p.startsWith('--')).map((p) => s.getPropertyValue(p)).join('|');
    }));
  const before = await read();
  const defaults = Object.fromEntries(settings.flatMap((s) => (s.default === undefined ? [] : [[s.id, s.default]])));
  delete defaults.headingWeight; // also sets the name and role, which are 600 by default
  await page.evaluate((tokens) => {
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value);
  }, tokensFor(defaults));
  expect(await read()).toEqual(before);
});

test('it shows the real pages, unchanged until something is edited', async ({ page }) => {
  await open(page);
  await expect(site(page).locator('[data-card]')).toHaveCount(8);
  expect(await draft(page)).toEqual({});
  const inline = await site(page).locator('html').getAttribute('style');
  expect(inline ?? '').toBe('');
  await expect(page.locator('#contrast')).toHaveText('Contrast: no problems found');
});

test('colors reach every part they name', async ({ page }) => {
  await open(page);
  const parts: [string, string, string][] = [
    ['background', 'body', 'background-color'], ['text', 'body', 'color'], ['secondaryText', '.meta', 'color'],
    ['line', '.site-header', 'border-bottom-color'], ['card', '.card', 'background-color'],
    ['activeButton', '[data-filter=all]', 'background-color'], ['activeButtonText', '[data-filter=all]', 'color'],
    ['button', '[data-filter=category-a]', 'background-color'], ['buttonText', '[data-filter=category-a]', 'color'],
    ['buttonBorder', '[data-filter=category-a]', 'border-top-color'], ['cta', '.cta', 'background-color'], ['ctaText', '.cta', 'color'],
  ];
  for (const [i, [id, selector, property]] of parts.entries()) {
    const n = 16 + i;
    await control(page, id).fill(`#${n.toString(16).repeat(3)}`);
    expect(await style(page, selector, property), id).toBe(`rgb(${n}, ${n}, ${n})`);
  }
  await control(page, 'gridOpacity').fill('100');
  await control(page, 'grid').fill('#abcdef');
  expect(await style(page, 'body', 'background-image')).toMatch(/linear-gradient\((rgb\(171, 205, 239\)|color\(srgb 0\.67\d* 0\.80\d* 0\.93\d*\))/);
});

test('linked colors follow until they get their own', async ({ page }) => {
  await open(page);
  await control(page, 'text').fill('#003366');
  await expect(control(page, 'activeButton')).toHaveValue('#003366');
  expect(await style(page, '[data-filter=all]', 'background-color')).toBe('rgb(0, 51, 102)');
  await control(page, 'activeButton').fill('#880000');
  await control(page, 'text').fill('#111111');
  expect(await style(page, '[data-filter=all]', 'background-color')).toBe('rgb(136, 0, 0)');
  await page.getByRole('button', { name: 'Reset Colors: Active button', exact: true }).click();
  expect(await style(page, '[data-filter=all]', 'background-color')).toBe('rgb(17, 17, 17)');
});

test('picker and HEX field stay in step; bad HEX is refused', async ({ page }) => {
  await open(page);
  await page.getByLabel('Background color picker').fill('#ffeedd');
  await expect(control(page, 'background')).toHaveValue('#ffeedd');
  await control(page, 'background').fill('#zzz');
  await expect(control(page, 'background')).toHaveAttribute('aria-invalid', 'true');
  expect(await draft(page)).toEqual({ background: '#ffeedd' });
  await control(page, 'background').fill('0af');
  await control(page, 'background').blur();
  await expect(control(page, 'background')).toHaveValue('#00aaff');
  await expect(page.getByLabel('Background color picker')).toHaveValue('#00aaff');
});

test('type, layout, borders and texture controls work', async ({ page }) => {
  await open(page);
  await importJson(page, {
    headingFont: 'georgia', headingSize: 56, headingWeight: 400, headingLineHeight: 1.1, headingTracking: 0.05,
    bodyFont: 'verdana', bodySize: 18, bodyWeight: 300, bodyLineHeight: 1.8, bodyTracking: 0.02,
    maxWidth: 960, sectionPadding: 64, columnGap: 40, rowGap: 60,
    lineWidth: 3, cardPadding: 12, cardBorder: 2, cardRadius: 10, buttonBorderWidth: 2, buttonRadius: 20, ctaStyle: 'button',
    gridSize: 40, gridOpacity: 50,
  });
  const expected: [string, string, string | RegExp][] = [
    ['#works-heading', 'font-family', /^Georgia/], ['#works-heading', 'font-size', '44px'], ['#works-heading', 'font-weight', '400'],
    ['#works-heading', 'letter-spacing', '2.2px'], ['#works-heading', 'line-height', '48.4px'], ['.intro__role', 'font-weight', '400'],
    ['.intro__role', 'font-family', /^Georgia/],
    ['body', 'font-family', /^Verdana/], ['body', 'font-size', '18px'], ['body', 'font-weight', '300'], ['body', 'line-height', '32.4px'],
    ['[data-filter=all]', 'letter-spacing', '0.36px'], ['.meta', 'font-size', '16.875px'],
    ['main', 'max-width', '960px'], ['#works', 'padding-top', '64px'], ['.grid', 'column-gap', '40px'], ['.grid', 'row-gap', '60px'],
    ['.site-header', 'border-bottom-width', '3px'], ['.card', 'padding-top', '12px'], ['.card', 'border-top-width', '2px'],
    ['.card', 'border-top-left-radius', '10px'], ['.media', 'border-top-left-radius', '10px'],
    ['[data-filter=all]', 'border-top-width', '2px'], ['[data-filter=all]', 'border-top-left-radius', '20px'],
    ['.cta', 'display', 'inline-block'], ['.cta', 'padding-left', '16px'], ['body', 'background-size', /^40px 40px/],
  ];
  for (const [selector, property, value] of expected) {
    const actual = await style(page, selector, property);
    if (value instanceof RegExp) expect(actual, `${selector} ${property}`).toMatch(value);
    else expect(actual, `${selector} ${property}`).toBe(value);
  }
});

test('project pages and the CV keep the draft', async ({ page }) => {
  await open(page);
  await importJson(page, { headingSize: 42, text: '#224466', cardRadius: 12, sectionPadding: 60 });
  await site(page).getByRole('link', { name: 'Project Title 01' }).click();
  await expect(site(page).locator('h1')).toHaveText('Project Title 01');
  expect(await style(page, 'h1', 'font-size')).toBe('42px');
  expect(await style(page, 'h1', 'color')).toBe('rgb(34, 68, 102)');
  expect(await style(page, '.project section', 'margin-top')).toBe('60px');
  expect(await style(page, 'figure img', 'border-top-left-radius')).toBe('12px');
  await expect(page.getByRole('link', { name: 'Project, full' })).toHaveAttribute('aria-current', 'page');
  // Editing while on a project page is live too.
  await control(page, 'headingSize').fill('50');
  expect(await style(page, 'h1', 'font-size')).toBe('50px');
  await page.getByRole('link', { name: 'CV' }).click();
  await expect(site(page).locator('h1')).toHaveText('CV');
  expect(await style(page, 'h1', 'font-size')).toBe('50px');
  await page.evaluate(() => history.back()); // goes back inside the preview
  await expect(site(page).locator('h1')).toHaveText('Project Title 01');
  expect(await style(page, 'h1', 'font-size')).toBe('50px');
});

test('pages are styled before they first show', async ({ page }) => {
  await open(page);
  await importJson(page, { background: '#102030' });
  await page.evaluate(() => {
    const original = window.designLab!.attach;
    window.designLab!.attach = (w) => {
      original(w);
      (window as unknown as { early: unknown }).early ??= [w.document.body === null, w.document.documentElement.style.getPropertyValue('--surface')];
    };
  });
  await page.getByRole('link', { name: 'CV' }).click();
  await expect(site(page).locator('h1')).toHaveText('CV');
  expect(await page.evaluate(() => (window as unknown as { early: unknown }).early)).toEqual([true, '#102030']);
});

test('the width switch gives real desktop and mobile layouts', async ({ page }) => {
  await open(page);
  const columns = () => style(page, '.grid', 'grid-template-columns').then((c) => c.split(' ').length);
  const width = () => site(page).locator('html').evaluate(() => innerWidth);
  expect([await width(), await columns()]).toEqual([1440, 2]);
  await importJson(page, { headingSize: 56, mobileHeadingScale: 75 });
  expect(await style(page, '#works-heading', 'font-size')).toBe('44px');
  await page.getByRole('button', { name: 'Mobile', exact: true }).click();
  await expect.poll(width).toBe(390);
  expect(await columns()).toBe(1);
  expect(await style(page, '#works-heading', 'font-size')).toBe('33px');
  expect(await site(page).locator('html').evaluate((e) => e.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Desktop', exact: true }).click();
  await expect.poll(columns).toBe(2);
});

test('extreme settings never cause sideways scrolling', async ({ page }) => {
  await open(page);
  await importJson(page, Object.fromEntries(settings.filter((s) => s.type === 'number').map((s) => [s.id, s.max])));
  for (const width of ['Desktop', 'Mobile']) {
    await page.getByRole('button', { name: width, exact: true }).click();
    for (const name of ['Overview', 'Project, full', 'CV']) {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
      await site(page).locator('footer').waitFor();
      const over = () => site(page).locator('html').evaluate((e) => e.scrollWidth - innerWidth);
      expect(await over(), `${name}, ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('undo, redo and reset', async ({ page }) => {
  await open(page);
  await expect(page.locator('#undo')).toBeDisabled();
  await control(page, 'text').fill('#112233');
  await control(page, 'bodySize').fill('20');
  await page.locator('#undo').click();
  expect(await draft(page)).toEqual({ text: '#112233' });
  expect(await style(page, 'body', 'font-size')).toBe('16px');
  await page.locator('#redo').click();
  expect(await draft(page)).toEqual({ text: '#112233', bodySize: 20 });
  await page.locator('#reset').click();
  expect(await draft(page)).toEqual({});
  expect(await style(page, 'body', 'color')).toBe('rgb(26, 26, 26)');
  await page.locator('#toggle-panel').focus();
  await page.keyboard.press('ControlOrMeta+z');
  expect(await draft(page)).toEqual({ text: '#112233', bodySize: 20 });
  await page.keyboard.press('ControlOrMeta+Shift+z');
  expect(await draft(page)).toEqual({});
});

test('dragging a slider is one undo step', async ({ page }) => {
  await open(page);
  const slider = page.getByLabel('Maximum width slider');
  await slider.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
  expect(await draft(page)).toEqual({ maxWidth: 1104 });
  await page.locator('#undo').click();
  expect(await draft(page)).toEqual({});
});

test('A and B can be saved, compared and kept after a reload', async ({ page }) => {
  await open(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(button('Show A')).toBeDisabled();
  await control(page, 'background').fill('#fff0f0');
  await button('Save as A').click();
  await control(page, 'background').fill('#f0f0ff');
  await button('Save as B').click();
  await button('Show A').click();
  expect(await style(page, 'body', 'background-color')).toBe('rgb(255, 240, 240)');
  await expect(button('Show A')).toHaveAttribute('aria-pressed', 'true');
  await button('Show B').click();
  expect(await style(page, 'body', 'background-color')).toBe('rgb(240, 240, 255)');
  await button('Mobile').click();

  await page.reload();
  await expect(site(page).locator('main')).toBeVisible();
  expect(await style(page, 'body', 'background-color')).toBe('rgb(240, 240, 255)');
  await expect(button('Mobile')).toHaveAttribute('aria-pressed', 'true');
  await button('Show A').click();
  expect(await style(page, 'body', 'background-color')).toBe('rgb(255, 240, 240)');
});

test('a damaged saved draft is ignored, and blocked storage is explained', async ({ page, browser, baseURL }) => {
  await page.addInitScript(() => localStorage.setItem('portfolio-design-lab', '{"values":{"text":"javascript:1"}}'));
  await open(page);
  await expect(page.locator('#status')).toHaveText(/could not be read/);
  expect(await draft(page)).toEqual({});

  const context = await browser.newContext({ baseURL });
  const blocked = await context.newPage();
  await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
  await open(blocked);
  await expect(blocked.locator('#storage-note')).toHaveText(/blocks storage/);
  await control(blocked, 'bodySize').fill('20');
  expect(await style(blocked, 'body', 'font-size')).toBe('20px');
  await context.close();
});

test('JSON goes out by copy or file and comes back in; bad input changes nothing', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await importJson(page, { text: '#223344', bodyFont: 'georgia', previewFade: 250 });
  await page.locator('#copy').click();
  await expect(page.locator('#status')).toHaveText('Copied.');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
  expect(file.suggestedFilename()).toBe('portfolio-design.json');
  const path = await file.path();

  await page.locator('#reset').click();
  await page.locator('#import').fill(copied);
  await page.locator('#apply').click();
  expect(await draft(page)).toEqual({ text: '#223344', bodyFont: 'georgia', previewFade: 250 });
  await page.locator('#reset').click();
  await page.locator('#file').setInputFiles(path);
  await expect.poll(() => draft(page)).toEqual({ text: '#223344', bodyFont: 'georgia', previewFade: 250 });

  await importJson(page, { text: '#000000', bodySize: 900, evil: '<img src=x onerror=alert(1)>' });
  await expect(page.locator('#import-errors li')).toHaveText(['bodySize: use a number from 14 to 22.', 'Unknown setting "evil".']);
  expect(await draft(page)).toEqual({ text: '#223344', bodyFont: 'georgia', previewFade: 250 });
});

test('when copying is blocked, the text is selected instead', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }));
  await open(page);
  await page.locator('#copy').click();
  await expect(page.locator('#status')).toHaveText(/press Ctrl\+C/);
  const selected = await page.locator('#export').evaluate((t: HTMLTextAreaElement) => t.value.slice(t.selectionStart, t.selectionEnd));
  expect(JSON.parse(selected).format).toBe('portfolio-design-lab');
});

test('contrast warnings appear and clear', async ({ page }) => {
  await open(page);
  await control(page, 'secondaryText').fill('#bbbbbb');
  await expect(page.locator('#contrast li')).toHaveText([/^Secondary text on background: 1\.9, needs 4\.5/, /^Inactive button edge/]);
  await page.locator('#undo').click();
  await expect(page.locator('#contrast')).toHaveText('Contrast: no problems found');
});

test('previews still play on hover, with an optional fade', async ({ page }) => {
  await open(page);
  const card = site(page).locator('[data-id=project-01]');
  const video = card.locator('video');
  expect(await style(page, '[data-id=project-01] video', 'transition-duration')).toBe('0s, 0s');
  await card.hover();
  await expect(card).toHaveAttribute('data-playing', '');
  await expect(video).toHaveCSS('opacity', '1');
  await site(page).locator('.intro').hover();
  await expect(video).toHaveCSS('visibility', 'hidden');
  await control(page, 'previewFade').fill('300');
  expect(await style(page, '[data-id=project-01] video', 'transition-duration')).toBe('0.3s, 0s');
  await card.hover();
  await expect(video).toHaveCSS('opacity', '1');
  await expect(video).toHaveCSS('visibility', 'visible');
});

test('ripple and lift run only when turned on, and never with reduced motion', async ({ page }) => {
  await open(page);
  const button = site(page).locator('[data-filter=category-a]');
  const ripples = site(page).locator('.lab-ripple');
  const press = async () => { await button.hover(); await page.mouse.down(); };
  await press();
  await expect(ripples).toHaveCount(0);
  await page.mouse.up();

  await importJson(page, { ripple: 1000, cardLift: 8, previewFade: 400, buttonFade: 300 });
  await press();
  await expect(ripples).toHaveCount(1);
  await page.mouse.up();
  await expect(ripples).toHaveCount(0);
  await site(page).locator('[data-id=project-01]').hover();
  await expect(site(page).locator('[data-id=project-01]')).toHaveCSS('translate', '0px -8px');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByText('Your device asks for reduced motion')).toBeVisible();
  await press();
  await expect(ripples).toBeHidden();
  await page.mouse.up();
  await site(page).locator('[data-id=project-01]').hover();
  await expect(site(page).locator('[data-id=project-01]')).toHaveCSS('translate', 'none');
  expect(await style(page, '[data-id=project-01] video', 'transition-duration')).toBe('0s, 0s');
  expect(await style(page, '[data-filter=all]', 'transition-duration')).toBe('0s, 0s, 0s');
});

test('the panel collapses, and the lab works in a phone-sized window', async ({ page }) => {
  await open(page);
  const width = () => page.locator('#screen').evaluate((e) => e.clientWidth);
  const before = await width();
  await page.getByRole('button', { name: 'Hide controls' }).click();
  await expect(page.locator('#panel')).toBeHidden();
  await expect.poll(width).toBeGreaterThan(before);
  await page.reload();
  await expect(page.locator('#panel')).toBeHidden();
  await page.getByRole('button', { name: 'Show controls' }).click();

  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await control(page, 'text').fill('#445566');
  expect(await style(page, 'body', 'color')).toBe('rgb(68, 85, 102)');
});

test('axe finds no problems in the lab itself', async ({ page }) => {
  await open(page);
  await control(page, 'text').fill('#aaaaaa');
  const { violations } = await new AxeBuilder({ page }).exclude('#preview').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
});

test('every token the lab sets exists in the site or is a lab prototype', async ({ page }) => {
  await page.goto('./');
  const missing = await page.evaluate(
    (tokens) => tokens.filter((t) => getComputedStyle(document.documentElement).getPropertyValue(t) === ''), allTokens);
  expect(missing).toEqual(['--lab-ripple', '--lab-lift']);
});
