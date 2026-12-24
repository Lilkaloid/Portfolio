// Checks of the content rules themselves. No browser involved.
import { expect, test } from '@playwright/test';
import { sortProjects } from '../src/lib/order';
import { dropEmptySections } from '../src/lib/sections';

const project = (title: string, year: number, extra: { month?: number; order?: number } = {}) => ({
  data: { title, year, ...extra },
});
const titles = (list: ReturnType<typeof project>[]) => list.map((p) => p.data.title).join(' ');

test.describe('project order', () => {
  const list = [
    project('old', 2020),
    project('spring', 2025, { month: 3 }),
    project('autumn', 2025, { month: 10 }),
    project('new', 2026),
  ];

  test('newest first by default, using month within a year', () => {
    expect(titles(sortProjects(list, 'newest-first'))).toBe('new autumn spring old');
    expect(titles(sortProjects(list, 'oldest-first'))).toBe('old spring autumn new');
  });

  test('same date falls back to title, counting numbers properly', () => {
    const same = [project('P10', 2025), project('P2', 2025), project('P1', 2025)];
    expect(titles(sortProjects(same, 'newest-first'))).toBe('P1 P2 P10');
  });

  test('an override takes its place and the rest keep date order', () => {
    const withOverride = (order: number) => [...list, project('PIN', 2010, { order })];
    expect(titles(sortProjects(withOverride(1), 'newest-first'))).toBe('PIN new autumn spring old');
    expect(titles(sortProjects(withOverride(3), 'newest-first'))).toBe('new autumn PIN spring old');
    expect(titles(sortProjects(withOverride(99), 'newest-first'))).toBe('new autumn spring old PIN');
  });

  test('two overrides for the same place end up side by side', () => {
    const both = [...list, project('B', 2010, { order: 2 }), project('A', 2012, { order: 2 })];
    expect(titles(sortProjects(both, 'newest-first'))).toBe('new A B autumn spring old');
  });
});

test.describe('empty text sections', () => {
  test('headings without content are removed', () => {
    expect(dropEmptySections('<h2 id="a">A</h2>\n<h2 id="b">B</h2>\n<p>text</p>\n<h2 id="c">C</h2>')).toBe(
      '<h2 id="b">B</h2>\n<p>text</p>\n',
    );
  });

  test('a comment does not count as content', () => {
    expect(dropEmptySections('<h2>A</h2>\n<!-- later -->\n')).toBe('');
  });

  test('a heading stays when only its sub-sections have content', () => {
    const html = '<h2>A</h2>\n<h3>A1</h3>\n<h3>A2</h3>\n<p>text</p>\n<h2>B</h2>\n<h3>B1</h3>';
    expect(dropEmptySections(html)).toBe('<h2>A</h2>\n<h3>A2</h3>\n<p>text</p>\n');
  });

  test('text before the first heading and image-only sections stay', () => {
    const html = '<p>intro</p>\n<h2>A</h2>\n<p><img src="x.png" alt="x"></p>';
    expect(dropEmptySections(html)).toBe(html);
    expect(dropEmptySections('')).toBe('');
  });
});
