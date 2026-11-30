import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { localeCookie, resolveLanguage, restaurantLocaleCookie, customerLanguage } from './config';
import { getLocaleRestaurant } from './restaurant';
import ar from './messages/ar.json';
import he from './messages/he.json';
import en from './messages/en.json';

const messages = { ar, he, en };
export default getRequestConfig(async () => {
  const jar = await cookies();
  const restaurant = await getLocaleRestaurant();
  const locale = restaurant ? customerLanguage(jar.get(restaurantLocaleCookie(restaurant.slug))?.value, restaurant) : resolveLanguage(jar.get(localeCookie)?.value);
  return { locale, messages: messages[locale], timeZone: 'Asia/Jerusalem' };
});
