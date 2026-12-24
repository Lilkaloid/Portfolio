import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categoryIds } from './config/site';

const requiredText = z.string().trim().min(1);

/** Optional text. Left out, left blank and spaces only all count as "not there". */
const optionalText = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => String(value ?? '').trim() || undefined);

const projects = defineCollection({
  // Files starting with "_" (the template) are not projects.
  loader: glob({ pattern: '[^_]*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      // Required: the overview card needs these.
      title: requiredText,
      category: z.enum(categoryIds),
      year: z.number().int(),
      /** One or two lines: what you did on the project. */
      contribution: requiredText,
      keyFrame: image(),
      keyFrameAlt: requiredText,

      // Ordering. See src/lib/order.ts.
      month: z.number().int().min(1).max(12).nullish().transform((v) => v ?? undefined),
      order: z.number().int().min(1).nullish().transform((v) => v ?? undefined),

      // Optional: anything missing or blank is hidden on the project page.
      role: optionalText,
      team: optionalText,
      tools: optionalText,
      /** Paths under public/. One format is enough. */
      video: z
        .object({ webm: optionalText, mp4: optionalText })
        .nullish()
        .transform((v) => (v?.webm || v?.mp4 ? v : undefined)),
      gallery: z
        .array(z.object({ src: image(), alt: requiredText, caption: optionalText }))
        .nullish()
        .transform((v) => v ?? []),
      links: z
        .array(z.object({ label: optionalText, href: z.union([z.url(), z.literal('')]).nullish() }))
        .nullish()
        .transform((v) => (v ?? []).flatMap(({ label, href }) => (label && href ? [{ label, href }] : []))),
    }),
});

export const collections = { projects };
