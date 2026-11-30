'use server';

import { cookies } from 'next/headers';
import { languageSchema } from '@/lib/validators/common';
import { localeCookie, restaurantLocaleCookie } from '@/i18n/config';
import { getLocaleRestaurant } from '@/i18n/restaurant';

export async function setLanguage(value: string) {
  const language = languageSchema.parse(value);
  const restaurant = await getLocaleRestaurant();
  if (restaurant && !restaurant.enabledLanguages.includes(language)) throw new Error('Language is not enabled.');
  (await cookies()).set(restaurant ? restaurantLocaleCookie(restaurant.slug) : localeCookie, language, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: 60 * 60 * 24 * 365,
  });
}
