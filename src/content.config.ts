import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const pillars = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/pillars',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({}).passthrough(),
});

const topicsDeep = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/topics-deep',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({}).passthrough(),
});

export const collections = { pillars, topicsDeep };
