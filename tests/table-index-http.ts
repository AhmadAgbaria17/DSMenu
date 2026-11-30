import assert from 'node:assert/strict';
import { chromium, expect, type Browser, type Page } from '@playwright/test';
import { Restaurant, Table, TableSession, ServiceCall } from '../src/models';
import { migrateTableSessionIndexes } from '../src/lib/table-session-indexes';
import ar from '../src/i18n/messages/ar.json';
import he from '../src/i18n/messages/he.json';
import en from '../src/i18n/messages/en.json';

export async function runTableIndexChecks(base: string, browserChecks = false) {
  const restaurant = await Restaurant.create({ name: 'Index Regression', slug: 'index-regression', plan: 'ORDERING', tableAccessCodeEnabled: true });
  const first = await Table.create({ restaurantId: restaurant._id, tableNumber: 1 });
  await Table.create({ restaurantId: restaurant._id, tableNumber: 2 });
  const internal = await TableSession.create({ restaurantId: restaurant._id, tableId: first._id, mode: 'MENU_ONLY', accessCodeRequired: false });
  // Even a visit with real service activity must survive the index repair intact.
  await ServiceCall.create({ restaurantId: restaurant._id, tableId: first._id, tableSessionId: internal._id, type: 'BILL' });
  const internalBefore = await TableSession.collection.findOne({ _id: internal._id });
  const callsBefore = await ServiceCall.find({ tableSessionId: internal._id }).lean();
  await TableSession.collection.createIndex({ restaurantId: 1, tableId: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
  const endpoint = (n: number) => `${base}/api/r/index-regression/tables/${n}`;
  const get = async (n: number, cookie = '') => (await fetch(endpoint(n) + '/session', { headers: { cookie } })).json();
  const post = (n: number, body: unknown, cookie = '', action = 'session') => fetch(endpoint(n) + '/' + action, { method: 'POST', headers: { Origin: base, cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.deepEqual(await get(1), { mode: 'CREATE' }); assert.deepEqual(await get(2), { mode: 'CREATE' });
  const blocked = await post(1, { action: 'CREATE', code: '527' });
  assert.equal(blocked.status, 409); assert.deepEqual(await blocked.json(), { error: { code: 'TABLE_SESSION_UNAVAILABLE' } });
  assert.equal(blocked.headers.get('set-cookie'), null);
  const working = await post(2, { action: 'CREATE', code: '314' }); assert.equal(working.status, 200);
  const workingId = (await working.json()).visitId as string;
  const workingCookie = working.headers.getSetCookie()[0].split(';')[0];
  const baseline = await TableSession.collection.findOne({ _id: (await TableSession.findById(workingId).orFail())._id });
  assert.deepEqual(await get(2, workingCookie), { mode: 'AUTHORIZED', visitId: workingId });

  let browser: Browser | undefined; let page: Page | undefined;
  try {
    if (browserChecks) {
      browser = await chromium.launch(); page = await browser.newPage();
      for (const [locale, messages] of [['ar', ar], ['he', he], ['en', en]] as const) {
        await page.context().addCookies([{ name: 'dsmenu-language-index-regression', value: locale, url: base }]);
        await page.goto(`${base}/r/index-regression?table=1`);
        await page.getByTestId('table-code-input').fill('527'); await page.getByTestId('table-code-submit').click();
        await expect(page.getByTestId('table-access-gate').getByRole('alert')).toHaveText(messages.TableAccess.needsStaff);
        await expect(page.getByTestId('table-access-gate').getByRole('alert')).not.toContainText(messages.TableAccess.failed);
        await expect(page.locator('html')).toHaveAttribute('dir', locale === 'en' ? 'ltr' : 'rtl');
      }
    }
    await migrateTableSessionIndexes(); await migrateTableSessionIndexes();
    assert.deepEqual(await TableSession.collection.findOne({ _id: internal._id }), internalBefore);
    assert.deepEqual(await ServiceCall.find({ tableSessionId: internal._id }).lean(), callsBefore);
    assert.deepEqual(await TableSession.collection.findOne({ _id: baseline!._id }), baseline, 'working Table 2 is not changed by migration');
    if (page) {
      await page.getByTestId('table-code-submit').click(); await expect(page.getByTestId('my-order-button')).toBeEnabled();
      await page.reload(); await expect(page.getByTestId('my-order-button')).toBeEnabled();
      const called = await page.request.post(endpoint(1) + '/service-calls', { headers: { Origin: base }, data: { type: 'WAITER' } });
      assert.equal(called.status(), 200);
      await page.goto(`${base}/r/index-regression?table=2`);
      await page.getByTestId('table-code-input').fill('314'); await page.getByTestId('table-code-submit').click();
      await expect(page.getByTestId('my-order-button')).toBeEnabled();
      await page.reload(); await expect(page.getByTestId('my-order-button')).toBeEnabled();
    }
    const state = await get(1);
    const repaired = await post(1, state.mode === 'CREATE' ? { action: 'CREATE', code: '527' } : { action: 'JOIN', code: '527', sessionId: state.sessionId });
    assert.equal(repaired.status, 200);
    const repairedId = (await repaired.json()).visitId as string;
    const cookie = repaired.headers.getSetCookie()[0].split(';')[0];
    assert.deepEqual(await get(1, cookie), { mode: 'AUTHORIZED', visitId: repairedId });
    assert.equal((await post(1, { type: 'WAITER' }, cookie, 'service-calls')).status, 200);
    assert.equal((await post(1, { action: 'JOIN', code: '000', sessionId: repairedId })).status, 403);
    assert.equal((await post(1, { type: 'WAITER' }, workingCookie, 'service-calls')).status, 401);
    assert.deepEqual(await get(2, workingCookie), { mode: 'AUTHORIZED', visitId: workingId });
    assert.equal(await TableSession.countDocuments({ tableId: first._id, status: 'ACTIVE' }), 2);
    assert.equal(await TableSession.countDocuments({ tableId: first._id, mode: 'ORDERING', status: 'ACTIVE' }), 1);
    console.log('PASS: exact Table 1 MENU_ONLY/ORDERING legacy-index collision, Table 2 baseline, handled error, non-destructive migration, refresh credentials, service calls and unchanged code/tenant isolation.' + (browserChecks ? ' AR/HE/EN browser error and both table flows passed.' : ''));
  } finally {
    await browser?.close();
    // Restore only index state if an assertion fails; no test data is deleted.
    await migrateTableSessionIndexes();
  }
}
