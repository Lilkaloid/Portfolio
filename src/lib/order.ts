// Project order. Pure functions, so they can be tested without a browser.

export type ProjectOrder = 'newest-first' | 'oldest-first';

export interface Sortable {
  data: {
    title: string;
    year: number;
    /** 1–12. Only needed to separate projects from the same year. */
    month?: number;
    /** Manual override: the place this project takes in the list, 1 = first. */
    order?: number;
  };
}

/**
 * Sorts by date, then puts projects with an `order` in the place they ask for;
 * the others keep their date order around them. Two projects asking for the same
 * place end up next to each other. Ties are sorted by title.
 */
export function sortProjects<T extends Sortable>(projects: readonly T[], direction: ProjectOrder): T[] {
  const sign = direction === 'oldest-first' ? 1 : -1;
  const byDate = (a: T, b: T) =>
    sign * (a.data.year - b.data.year || (a.data.month ?? 0) - (b.data.month ?? 0)) ||
    a.data.title.localeCompare(b.data.title, 'en', { numeric: true });

  const dated = projects.filter((p) => p.data.order === undefined).sort(byDate);
  const placed = projects
    .filter((p) => p.data.order !== undefined)
    .sort((a, b) => a.data.order! - b.data.order! || byDate(a, b));

  const result: T[] = [];
  while (dated.length || placed.length) {
    const placedIsDue = placed.length > 0 && (placed[0].data.order! <= result.length + 1 || !dated.length);
    result.push(placedIsDue ? placed.shift()! : dated.shift()!);
  }
  return result;
}
