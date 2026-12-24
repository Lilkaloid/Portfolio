import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const isMobile = () => test.info().project.name === 'mobile';
/** A finger tap on the phone profile, a mouse click on desktop. */
const press = (target: Locator) => (isMobile() ? target.tap() : target.click());
const visibleCards = (page: Page) => page.locator('[data-card]:visible');
const filter = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const card = (page: Page, n: number) => page.locator(`[data-id="project-0${n}"]`);

/** Ids of cards whose video is actually running. */
const playing = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLVideoElement>('video')]
      .filter((v) => !v.paused)
      .map((v) => v.closest<HTMLElement>('[data-card]')!.dataset.id),
  );

/** Ids of cards showing their video instead of the key frame. */
const revealed = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLVideoElement>('[data-card] video')]
      .filter((v) => getComputedStyle(v).visibility === 'visible')
      .map((v) => v.closest<HTMLElement>('[data-card]')!.dataset.id),
  );

/** Names of video files requested so far. */
const requestedVideos = (page: Page) =>
  page.evaluate(() => [
    ...new Set(
      performance
        .getEntriesByType('resource')
        .map((r) => r.name.match(/project-\d+\.(webm|mp4)/)?.[0])
        .filter(Boolean),
    ),
  ]);

/** Puts a card's media centre `offset` px below the viewport centre. */
const centre = (page: Page, n: number, offset = 0) =>
  card(page, n).locator('[data-media]').evaluate((el, offset) => {
    const r = el.getBoundingClientRect();
    window.scrollBy({ top: r.top + r.height / 2 - innerHeight / 2 - offset, behavior: 'instant' });
  }, offset);

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test.describe('navigation and layout', () => {
  test('header links reach every destination', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link')).toHaveText(['Home', 'Works', 'Bio', 'CV', 'Contact']);
    for (const [link, id] of [['Works', 'works'], ['Bio', 'bio'], ['Contact', 'contact']]) {
      await press(nav.getByRole('link', { name: link }));
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
    await press(nav.getByRole('link', { name: 'Home' }));
    await expect.poll(() => scrollY(page)).toBe(0);
    await press(nav.getByRole('link', { name: 'CV' }));
    await expect(page.getByRole('heading', { level: 1, name: 'CV' })).toBeVisible();
  });

  test('grid has two equal columns on desktop and one on mobile', async ({ page }) => {
    await page.goto('./');
    const a = (await card(page, 1).boundingBox())!;
    const b = (await card(page, 2).boundingBox())!;
    expect(Math.abs(a.width - b.width)).toBeLessThan(1);
    if (isMobile()) expect(b.y).toBeGreaterThan(a.y + a.height - 1);
    else expect(b.y).toBe(a.y);
  });

  test('no page scrolls sideways at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ['./', './projects/project-01/', './cv/']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    }
  });

  test('cards show key frame, title, category, year and contribution', async ({ page }) => {
    await page.goto('./');
    const first = card(page, 1);
    await expect(first.getByRole('img')).toBeVisible();
    await expect(first.getByRole('heading')).toHaveText('Project Title 01');
    await expect(first).toContainText('Category A · 2026');
    await expect(first).toContainText('Placeholder contribution summary');
  });
});

test.describe('filters', () => {
  test('filter, reflow, active state, status and URL', async ({ page }) => {
    await page.goto('./');
    await expect(visibleCards(page)).toHaveCount(8);
    const firstSlot = (await card(page, 1).boundingBox())!;

    await press(filter(page, 'Category B'));
    await expect(visibleCards(page)).toHaveCount(3);
    await expect(filter(page, 'Category B')).toHaveAttribute('aria-pressed', 'true');
    await expect(filter(page, 'All')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('status')).toHaveText('3 of 8 projects: Category B');
    await expect(page).toHaveURL(/\?category=category-b$/);
    // Project 02 moves into the slot project 01 left.
    const moved = (await card(page, 2).boundingBox())!;
    expect(moved.x).toBe(firstSlot.x);
    expect(moved.y).toBe(firstSlot.y);

    await press(filter(page, 'All'));
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(page).not.toHaveURL(/category/);
  });

  test('filter can be linked to; unknown values fall back to All', async ({ page }) => {
    await page.goto('./?category=category-c');
    await expect(visibleCards(page)).toHaveCount(2);
    await page.goto('./?category=nope');
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(filter(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('returning to the overview', () => {
  async function openFiltered(page: Page) {
    await page.goto('./');
    await press(filter(page, 'Category A'));
    await centre(page, 6);
    const y = await scrollY(page);
    expect(y).toBeGreaterThan(100);
    await press(card(page, 6).getByRole('link'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Project Title 06');
    return y;
  }
  async function expectRestored(page: Page, y: number) {
    await expect(filter(page, 'Category A')).toHaveAttribute('aria-pressed', 'true');
    await expect(visibleCards(page)).toHaveCount(3);
    await expect.poll(async () => Math.abs((await scrollY(page)) - y)).toBeLessThanOrEqual(1);
  }

  test('browser Back', async ({ page }) => {
    const y = await openFiltered(page);
    await page.goBack();
    await expectRestored(page, y);
  });

  test('"Back to works" link', async ({ page }) => {
    const y = await openFiltered(page);
    await press(page.getByRole('link', { name: 'Back to works' }));
    await expectRestored(page, y);
    await expect(page).toHaveURL(/\?category=category-a$/);
  });

  test('"Back to works" after moving on to another project', async ({ page }) => {
    const y = await openFiltered(page);
    await press(page.getByRole('link', { name: /^Next:/ }));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Project Title 07');
    await press(page.getByRole('link', { name: 'Back to works' }));
    await expectRestored(page, y);
  });

  test('header Works link keeps the filter', async ({ page }) => {
    await openFiltered(page);
    await press(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Works' }));
    await expect(filter(page, 'Category A')).toHaveAttribute('aria-pressed', 'true');
  });

  test('project opened directly still links to the overview', async ({ page }) => {
    await page.goto('./projects/project-03/');
    await press(page.getByRole('link', { name: 'Back to works' }));
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(page).toHaveURL(/#works$/);
  });
});

/** Records the highest number of videos ever playing at once. */
const trackMax = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { max: number };
    w.max = 0;
    setInterval(() => {
      w.max = Math.max(w.max, [...document.querySelectorAll('video')].filter((v) => !v.paused).length);
    }, 5);
  });
const maxPlaying = (page: Page) => page.evaluate(() => (window as unknown as { max: number }).max);

/** Long enough for a preview to have started if it was going to. */
const settle = (page: Page) => page.waitForTimeout(400);

test.describe('video previews with a mouse', () => {
  test.beforeEach(() => test.skip(isMobile(), 'touch devices have no hover'));

  test('nothing plays on load or while scrolling', async ({ page }) => {
    await page.goto('./');
    await settle(page);
    expect(await playing(page)).toEqual([]);
    for (const n of [3, 5]) {
      await centre(page, n);
      await settle(page);
      expect(await playing(page)).toEqual([]);
    }
  });

  test('only the hovered card plays, muted, and stops when the mouse leaves', async ({ page }) => {
    await page.goto('./');
    await trackMax(page);
    for (const n of [1, 2, 3]) {
      await card(page, n).hover();
      await expect.poll(() => playing(page)).toEqual([`project-0${n}`]);
      const video = card(page, n).locator('video');
      await expect.poll(() => revealed(page)).toEqual([`project-0${n}`]);
      expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    }
    await page.mouse.move(2, 2);
    await expect.poll(() => playing(page)).toEqual([]);
    expect(await revealed(page)).toEqual([]);
    expect(await maxPlaying(page)).toBe(1);
  });

  test('a preview can be replayed', async ({ page }) => {
    await page.goto('./');
    for (const n of [1, 2, 1, 2]) {
      await card(page, n).hover();
      await expect.poll(() => revealed(page)).toEqual([`project-0${n}`]);
      const time = () => card(page, n).locator('video').evaluate((v: HTMLVideoElement) => v.currentTime);
      await expect.poll(time).toBeGreaterThan(0.1);
    }
  });

  test('videos are requested only when hovered', async ({ page }) => {
    await page.goto('./');
    await centre(page, 7);
    await settle(page);
    expect(await requestedVideos(page)).toEqual([]);
    await card(page, 5).hover();
    await expect.poll(() => playing(page)).toEqual(['project-05']);
    expect(await requestedVideos(page)).toEqual(['project-05.webm']);
  });

  test('hovering a project without a clip plays nothing', async ({ page }) => {
    await page.goto('./');
    await card(page, 8).hover();
    await settle(page);
    expect(await playing(page)).toEqual([]);
  });

  test('keyboard focus works like hover', async ({ page }) => {
    await page.goto('./');
    await filter(page, 'Category C').focus();
    await page.keyboard.press('Tab');
    await expect(card(page, 1).getByRole('link')).toBeFocused();
    await expect.poll(() => playing(page)).toEqual(['project-01']);
    await page.keyboard.press('Tab');
    await expect.poll(() => playing(page)).toEqual(['project-02']);
  });

  test('the pause button appears only with reduced motion, where previews start off', async ({ page }) => {
    const toggle = page.locator('[data-preview-toggle]');
    await page.goto('./');
    await expect(toggle).toBeHidden();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(toggle).toHaveText('Play previews');
    await card(page, 1).hover();
    await settle(page);
    expect(await playing(page)).toEqual([]);
    await press(toggle);
    await card(page, 1).hover();
    await expect.poll(() => playing(page)).toEqual(['project-01']);
  });
});

test.describe('video previews on touch screens', () => {
  test.beforeEach(() => test.skip(!isMobile(), 'mouse devices use hover'));

  test('the card nearest the centre plays, muted, and is the only one', async ({ page }) => {
    await page.goto('./');
    for (const n of [3, 5, 1]) {
      await centre(page, n, 5);
      await expect.poll(() => playing(page)).toEqual([`project-0${n}`]);
      const video = card(page, n).locator('video');
      await expect.poll(() => revealed(page)).toEqual([`project-0${n}`]);
      expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    }
  });

  test('side-by-side cards on a tablet take turns as the row crosses the centre', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.goto('./');
    await centre(page, 3, 40);
    await expect.poll(() => playing(page)).toEqual(['project-03']);
    await centre(page, 3, -40);
    await expect.poll(() => playing(page)).toEqual(['project-04']);
  });

  test('never more than one plays during continuous scrolling', async ({ page }) => {
    await page.goto('./');
    await trackMax(page);
    for (let i = 0; i < 25; i++) {
      await page.evaluate(() => window.scrollBy({ top: 90, behavior: 'instant' }));
      await page.waitForTimeout(i % 3 ? 40 : 200);
    }
    expect(await maxPlaying(page)).toBe(1);
  });

  test('nothing plays at the bio, or for a project without a clip', async ({ page }) => {
    await page.goto('./');
    await centre(page, 1, 5);
    await expect.poll(() => playing(page)).toHaveLength(1);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => playing(page)).toEqual([]);
    await centre(page, 8, -5);
    await settle(page);
    expect(await playing(page)).toEqual([]);
  });

  test('filtering moves playback to a visible card', async ({ page }) => {
    await page.goto('./');
    await centre(page, 1, 5);
    await expect.poll(() => playing(page)).toEqual(['project-01']);
    await press(filter(page, 'Category B'));
    await centre(page, 2, 5);
    await expect.poll(() => playing(page)).toEqual(['project-02']);
  });

  test('using a mouse on a touch device switches to hover', async ({ page }) => {
    await page.goto('./');
    await centre(page, 1, 5);
    await expect.poll(() => playing(page)).toEqual(['project-01']);
    await card(page, 2).hover();
    await expect.poll(() => playing(page)).toEqual(['project-02']);
    await expect(page.locator('[data-preview-toggle]')).toBeHidden();
    await page.mouse.move(2, 2);
    await expect.poll(() => playing(page)).toEqual([]);
  });

  test('previews can be paused, and the choice is remembered', async ({ page }) => {
    await page.goto('./');
    await centre(page, 1, 5);
    await expect.poll(() => playing(page)).toHaveLength(1);
    await press(page.getByRole('button', { name: 'Pause previews' }));
    await expect.poll(() => playing(page)).toEqual([]);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Play previews' })).toBeVisible();
    await settle(page);
    expect(await playing(page)).toEqual([]);
  });

  test('reduced motion turns autoplay off until asked for', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await centre(page, 1, 5);
    await settle(page);
    expect(await playing(page)).toEqual([]);
    await press(page.getByRole('button', { name: 'Play previews' }));
    await expect.poll(() => playing(page)).toHaveLength(1);
  });
});

test.describe('optional project content', () => {
  const headings = (page: Page) => page.locator('main h2').allTextContents();

  test('a full project shows every section', async ({ page }) => {
    await page.goto('./projects/project-01/');
    expect(await headings(page)).toEqual(['Overview', 'My contribution', 'Process', 'Outcome', 'Video', 'Gallery']);
    await expect(page.locator('main dt')).toHaveText(['Category', 'Year', 'Role', 'Team', 'Tools', 'Links']);
  });

  test('blank fields and empty sections are hidden', async ({ page }) => {
    await page.goto('./projects/project-07/');
    expect(await headings(page)).toEqual(['Overview', 'Outcome', 'Video']);
    await expect(page.locator('main dt')).toHaveText(['Category', 'Year', 'Role']);
  });

  test('a project with only required fields leaves no gaps', async ({ page }) => {
    await page.goto('./projects/project-08/');
    expect(await headings(page)).toEqual([]);
    await expect(page.locator('main dt')).toHaveText(['Category', 'Year']);
    // Nothing between the key frame and the previous/next links but the normal margin.
    const media = (await page.locator('.media').boundingBox())!;
    const pager = (await page.getByRole('navigation', { name: 'More projects' }).boundingBox())!;
    expect(Math.round(pager.y - media.y - media.height)).toBe(32);
  });

  test('overview and previous/next links share one order', async ({ page }) => {
    await page.goto('./');
    const titles = await page.locator('[data-card] h3').allTextContents();
    const years = (await page.locator('[data-card] .meta').allTextContents()).map((t) => Number(t.slice(-4)));
    expect(years).toEqual([...years].sort((a, b) => b - a));
    await page.goto('./projects/project-04/');
    const pager = page.getByRole('navigation', { name: 'More projects' }).getByRole('link');
    const i = titles.indexOf('Project Title 04');
    await expect(pager).toHaveText([`Previous: ${titles[i - 1]}`, `Next: ${titles[i + 1]}`]);
  });
});

test.describe('media loading', () => {
  test('nothing shifts while pages load', async ({ page }) => {
    for (const path of ['./', './?category=category-b', './projects/project-01/']) {
      await page.goto(path);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await settle(page);
      const shift = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let total = 0;
            new PerformanceObserver((list) => {
              for (const e of list.getEntries()) total += (e as PerformanceEntry & { value: number }).value;
            }).observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => resolve(total), 100);
          }),
      );
      expect(shift, path).toBe(0);
    }
  });

  test('offscreen images are lazy and every image reserves its size', async ({ page }) => {
    for (const [path, eager] of [['./', 2], ['./projects/project-01/', 1]] as const) {
      await page.goto(path);
      const images = await page.locator('main img').evaluateAll((all) =>
        (all as HTMLImageElement[]).map((i) => ({
          lazy: i.loading === 'lazy',
          sized: i.hasAttribute('width') && i.hasAttribute('height'),
          responsive: i.srcset !== '' && i.sizes !== '',
        })),
      );
      expect(images.filter((i) => !i.lazy)).toHaveLength(eager);
      expect(images.every((i) => i.sized && i.responsive)).toBe(true);
    }
  });

  test('the project page loads its video poster and file only when needed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 }); // keeps the player well below the fold
    await page.goto('./projects/project-01/');
    const player = page.locator('video');
    expect(await player.getAttribute('poster')).toBeNull();
    await player.scrollIntoViewIfNeeded();
    await expect(player).toHaveAttribute('poster', /\.webp$/);
    expect(await requestedVideos(page)).toEqual([]);
    await player.evaluate((v: HTMLVideoElement) => v.play());
    expect(await requestedVideos(page)).toEqual(['project-01.webm']);
  });
});

test.describe('screen sizes', () => {
  const sizes = [
    [320, 568], [360, 800], [390, 844], [430, 932], [844, 390], // phones
    [768, 1024], [820, 1180], [1180, 820], // tablets
    [1280, 720], [1440, 900], [1920, 1080], [2560, 1440], // desktops
  ];
  test('no sideways scrolling, and the right number of columns', async ({ page }) => {
    for (const path of ['./', './projects/project-01/', './projects/project-08/', './cv/']) {
      await page.goto(path);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const label = `${path} at ${width}x${height}`;
        expect(await page.evaluate(() => document.documentElement.scrollWidth), label).toBeLessThanOrEqual(width);
        if (path !== './') continue;
        const a = (await card(page, 1).boundingBox())!;
        const b = (await card(page, 2).boundingBox())!;
        expect(a.y === b.y, label).toBe(width >= 704);
      }
    }
  });
});

test.describe('accessibility', () => {
  for (const path of ['./', './projects/project-01/', './projects/project-08/', './cv/']) {
    test(`axe finds no violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    });
  }

  test('keyboard: skip link, then filter with Enter', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await filter(page, 'Category C').focus();
    await page.keyboard.press('Enter');
    await expect(visibleCards(page)).toHaveCount(2);
    await expect(filter(page, 'Category C')).toBeFocused();
  });

  test('without JavaScript all projects show and dead controls do not', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(baseURL!);
    await expect(visibleCards(page)).toHaveCount(8);
    await expect(page.locator('[data-toolbar]')).toBeHidden();
    await context.close();
  });
});
