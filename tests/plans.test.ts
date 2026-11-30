import assert from 'node:assert/strict';
import test from 'node:test';
import { canUseOrdering, monthlyPlanPrices, isTableAccessCodeRequired, tableSessionScope, tableSessionMode } from '../src/lib/plans';
import { Restaurant } from '../src/models';
import { onboardRestaurantSchema, restaurantUpdateSchema } from '../src/lib/validators/platform';
import { restaurantInput } from '../src/lib/validators/menu-management';

test('table codes and credential scopes respect plan without weakening legacy ordering', () => {
  for (const enabled of [undefined, true, false]) assert.equal(isTableAccessCodeRequired('MENU_ONLY', enabled), false);
  for (const plan of [undefined, 'ORDERING']) {
    assert.equal(isTableAccessCodeRequired(plan, true), true);
    assert.equal(isTableAccessCodeRequired(plan, undefined), true);
    assert.equal(isTableAccessCodeRequired(plan, false), false);
    assert.equal(tableSessionMode(plan), 'ORDERING');
    assert.deepEqual(tableSessionScope(plan), { mode: { $ne: 'MENU_ONLY' } });
  }
  assert.deepEqual(tableSessionScope('MENU_ONLY'), { mode: 'MENU_ONLY' });
});

test('plans default legacy restaurants to ordering and fail closed for unknown values', async () => {
  assert.equal(canUseOrdering(undefined), true); assert.equal(canUseOrdering('ORDERING'), true);
  for (const value of ['MENU_ONLY', 'premium', null, true]) assert.equal(canUseOrdering(value), false);
  assert.deepEqual(monthlyPlanPrices, { MENU_ONLY: 10000, ORDERING: 15000 });
  assert.equal(new Restaurant({ name: 'Legacy', slug: 'legacy' }).plan, 'ORDERING');
  await assert.rejects(new Restaurant({ name: 'Invalid', slug: 'invalid', plan: 'premium' }).validate());
});
test('platform creation requires an explicit valid plan and staff settings reject plan injection', () => {
  const input = { defaultLanguage: 'ar', name: 'Cafe Menu', slug: 'cafe-menu', ownerName: 'Owner', ownerEmail: 'owner@cafe.local', password: 'secure-password-123' };
  for (const plan of ['MENU_ONLY', 'ORDERING']) assert.equal(onboardRestaurantSchema.safeParse({ ...input, plan }).success, true);
  for (const plan of [undefined, null, 'premium', true]) assert.equal(onboardRestaurantSchema.safeParse({ ...input, plan }).success, false);
  assert.equal(restaurantUpdateSchema.safeParse({ plan: 'MENU_ONLY' }).success, true);
  assert.equal(restaurantUpdateSchema.safeParse({ plan: 'premium' }).success, false);
  assert.equal(restaurantUpdateSchema.safeParse({}).success, false);
  assert.equal(restaurantInput.safeParse({ name: 'Cafe', description: '', phone: '', whatsapp: '', address: '', googleMapsUrl: '', instagramUrl: '', primaryColor: '#ffffff', plan: 'ORDERING' }).success, false);
});
