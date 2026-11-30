import { restaurantPlans } from '@/lib/plans';
import { z } from 'zod';
import { languageSchema } from './common';
import { createRestaurantSchema } from './restaurant-admin';
import { createStaffSchema } from './staff';
export const onboardRestaurantSchema = createRestaurantSchema.extend({
  plan: z.enum(restaurantPlans),
  defaultLanguage: languageSchema,
  ownerName: createStaffSchema.shape.name, ownerEmail: createStaffSchema.shape.email,
  password: createStaffSchema.shape.password,
}).strict();
export const restaurantUpdateSchema = z.object({ isActive: z.boolean().optional(), plan: z.enum(restaurantPlans).optional() }).strict().refine(value => value.isActive !== undefined || value.plan !== undefined);
