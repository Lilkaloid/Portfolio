import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categoryIds } from './config/site';

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      category: z.enum(categoryIds),
      year: z.number().int(),
      /** Position on the overview, lowest first. */
      order: z.number(),
      /** One or two lines: what you did on the project. */
      contribution: z.string(),
      role: z.string(),
      team: z.string(),
      tools: z.string(),
      keyFrame: image(),
      keyFrameAlt: z.string(),
      /** Paths under public/. Omit for an image-only project. */
      video: z.object({ webm: z.string(), mp4: z.string() }).optional(),
      gallery: z.array(z.object({ src: image(), alt: z.string(), caption: z.string() })).default([]),
      links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
    }),
});

export const collections = { projects };
