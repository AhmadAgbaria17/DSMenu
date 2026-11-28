import assert from 'node:assert/strict';
import test from 'node:test';
import { isLegacyTableSessionConflict } from '../src/lib/customer-errors';

test('only the obsolete active-table constraint is classified as a session configuration error', () => {
  assert.equal(isLegacyTableSessionConflict({ code: 11000, keyPattern: { restaurantId: 1, tableId: 1 } }), true);
  for (const error of [null, new Error(), { code: 11000 }, { code: 42, keyPattern: { restaurantId: 1, tableId: 1 } },
    { code: 11000, keyPattern: { restaurantId: 1, tableId: 1, mode: 1 } },
    { code: 11000, keyPattern: { restaurantId: 1, tableNumber: 1 } }]) {
    assert.equal(isLegacyTableSessionConflict(error), false);
  }
});
