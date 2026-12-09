import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const paginas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/paginas' }),
  schema: z.object({ titulo: z.string(), entrada: z.string(), revisar: z.boolean().default(false) }),
});

const avances = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/avances' }),
  schema: z.object({ titulo: z.string(), fecha: z.coerce.date(), lang: z.enum(['es', 'en']), revisar: z.boolean().default(false) }),
});

export const collections = { paginas, avances };
