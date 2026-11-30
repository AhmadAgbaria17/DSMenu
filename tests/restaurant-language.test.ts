import assert from 'node:assert/strict';
import test from 'node:test';
import { customerLanguage, restaurantLanguages, restaurantLocaleCookie } from '../src/i18n/config';
import { onboardRestaurantSchema } from '../src/lib/validators/platform';
import { Restaurant } from '../src/models';

test('onboarding requires a supported default and rejects inconsistent enabled languages', async () => {
  const input = { name: 'Languages', slug: 'languages', plan: 'ORDERING', ownerName: 'Owner', ownerEmail: 'owner@languages.local', password: 'secure-password-123' };
  for (const defaultLanguage of ['ar', 'he', 'en']) assert.equal(onboardRestaurantSchema.safeParse({ ...input, defaultLanguage }).success, true);
  for (const defaultLanguage of [undefined, null, 'fr', 'Hebrew', true]) assert.equal(onboardRestaurantSchema.safeParse({ ...input, defaultLanguage }).success, false);
  assert.equal(onboardRestaurantSchema.safeParse({ ...input, defaultLanguage: 'en', enabledLanguages: ['ar', 'he'] }).success, false);
  await assert.rejects(new Restaurant({ name: 'Invalid', slug: 'invalid', defaultLanguage: 'en', enabledLanguages: ['ar', 'he'] }).validate());
});
test('restaurant preference wins only when supported and enabled; legacy defaults to Arabic', () => {
  const settings = restaurantLanguages({ defaultLanguage: 'he', enabledLanguages: ['ar', 'he', 'en'] });
  assert.equal(customerLanguage(undefined, settings), 'he');
  assert.equal(customerLanguage('en', settings), 'en');
  assert.equal(customerLanguage('fr', settings), 'he');
  assert.equal(customerLanguage('ar', restaurantLanguages({ defaultLanguage: 'he', enabledLanguages: ['he', 'en'] })), 'he');
  assert.equal(customerLanguage(undefined, restaurantLanguages({})), 'ar');
  assert.notEqual(restaurantLocaleCookie('one'), restaurantLocaleCookie('two'));
});
