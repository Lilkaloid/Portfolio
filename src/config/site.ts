// Site-wide placeholder content. Replace the values; the structure can stay.
import type { ProjectOrder } from '../lib/order';

export const site = {
  name: 'Your Name',
  role: 'Role / discipline',
  summary: 'One-sentence summary: what you do, what you are looking for, and when you are available.',
  /** Keep search engines out until the real content is in. */
  noindex: true,
  /** Default project order: 'newest-first' or 'oldest-first'. Single projects can override it with `order`. */
  projectOrder: 'newest-first' as ProjectOrder,
  /** Path under public/ (e.g. "/cv.pdf"). While null, the CV page says the PDF is coming. */
  cvPdf: null as string | null,
  contact: [
    { label: 'Email', text: 'you@example.com', href: 'mailto:you@example.com' },
    { label: 'LinkedIn', text: 'linkedin.com/in/placeholder', href: 'https://example.com/linkedin' },
    { label: 'Portfolio link', text: 'example.com/placeholder', href: 'https://example.com/' },
  ],
};

/** Filter order on the overview. `id` is used in project files and in ?category=. */
export const categories = [
  { id: 'category-a', label: 'Category A' },
  { id: 'category-b', label: 'Category B' },
  { id: 'category-c', label: 'Category C' },
] as const;

export const categoryIds = categories.map((c) => c.id);
export const categoryLabel = (id: string) => categories.find((c) => c.id === id)?.label ?? id;

/** Prefix a root-relative path with the configured base path. */
export const url = (path: string) => import.meta.env.BASE_URL.replace(/\/$/, '') + path;
