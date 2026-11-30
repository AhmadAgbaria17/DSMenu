import { z } from 'zod';
import { languageSchema, slugSchema } from './common';
// Onboarding enables all three languages; the default is independently selected.
export const createRestaurantSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug: slugSchema,
  defaultLanguage: languageSchema.default('ar'),
  enabledLanguages: z.array(languageSchema).length(3).refine(values => new Set(values).size === 3).default(['ar', 'he', 'en']),
  currency: z.literal('ILS').default('ILS'),
}).strict();
