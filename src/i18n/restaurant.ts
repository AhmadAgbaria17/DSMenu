import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { connectMongo } from '@/lib/mongodb';
import { Restaurant } from '@/models';
import { slugSchema } from '@/lib/validators/common';
import { restaurantLanguages } from './config';

export const getLocaleRestaurant = cache(async () => {
  const slug = slugSchema.safeParse((await headers()).get('x-dsmenu-restaurant'));
  if (!slug.success) return null;
  await connectMongo();
  const restaurant = await Restaurant.findOne({ slug: slug.data, isActive: true }).select('slug defaultLanguage enabledLanguages').lean();
  return restaurant ? { slug: restaurant.slug, ...restaurantLanguages(restaurant) } : null;
});
