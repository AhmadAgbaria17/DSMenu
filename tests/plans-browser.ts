import assert from 'node:assert/strict';
import { chromium, expect, type Page } from '@playwright/test';
import { Restaurant, Order, ServiceCall, Table } from '../src/models';
import { enterTableFixture } from './table-access-fixture';
import { mockRealtime } from './realtime-transport';
import ar from '../src/i18n/messages/ar.json';
import he from '../src/i18n/messages/he.json';
import en from '../src/i18n/messages/en.json';

export async function runPlanBrowserChecks(base: string, admin: { email: string; password: string }, fixture: { id: string; productId: string; ownerEmail: string; password: string; slug: string }) {
  const browser = await chromium.launch();
  const staffContext = await browser.newContext(); const adminContext = await browser.newContext(); const customer = await browser.newContext({ viewport: { width: 390, height: 844 } });
  for (const context of [staffContext, adminContext, customer]) await mockRealtime(context);
  const staff = await staffContext.newPage(); const platform = await adminContext.newPage(); const menu = await customer.newPage();
  const login = async (page: Page, email: string) => {
    await page.goto(base + '/login'); await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(email); await page.getByLabel('Password', { exact: true }).fill(fixture.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
  };
  try {
    await login(platform, admin.email); await expect(platform).toHaveURL(base + '/admin');
    await platform.goto(base + '/admin/restaurants/new');
    await platform.getByLabel('Restaurant name', { exact: true }).fill('Browser Menu Plan'); await platform.getByLabel('Slug', { exact: true }).fill('browser-menu-plan');
    await platform.getByLabel('Owner name', { exact: true }).fill('Menu Owner'); await platform.getByLabel('Owner email', { exact: true }).fill('owner@browser-menu-plan.local'); await platform.getByLabel('Temporary password', { exact: true }).fill(fixture.password);
    await platform.locator('input[name=plan][value=MENU_ONLY]').check();
    await platform.getByRole('button', { name: 'Create', exact: true }).click(); await expect(platform.getByRole('status')).toContainText('Restaurant and owner created successfully');
    assert.equal((await Restaurant.findOne({ slug: 'browser-menu-plan' }).orFail()).plan, 'MENU_ONLY');
    await login(staff, fixture.ownerEmail); await expect(staff).toHaveURL(base + '/dashboard');
    await expect(staff.locator('a[href="/dashboard/orders"]')).toHaveCount(0); await expect(staff.getByTestId('today-orders')).toHaveCount(0);
    await staff.goto(base + '/dashboard/qr-codes'); await expect(staff.getByTestId('takeaway-qr')).toHaveCount(0); await expect(staff.getByTestId('qr-url')).toContainText('table=7');
    await staff.goto(base + '/dashboard/orders'); await expect(staff.getByTestId('ordering-unavailable')).toContainText(en.Plans.disabled);
    await staff.goto(base + '/dashboard/settings');
    await expect(staff.locator('input[name=kitchenPrintingEnabled],select[name=plan]')).toHaveCount(0);
    await expect(staff.locator('input[name=tableAccessCodeEnabled]')).toHaveCount(0);
    await staff.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(staff.getByText('Saved successfully', { exact: true })).toBeVisible();
    assert.equal((await Restaurant.findById(fixture.id).orFail()).kitchenPrintingEnabled, true);
    assert.equal((await Restaurant.findById(fixture.id).orFail()).tableAccessCodeEnabled, true);
    const emptyTable = await staff.request.post(base + '/api/dashboard/tables', { headers: { Origin: base }, data: { tableNumber: 8, label: '' } }); assert.equal(emptyTable.status(), 200);
    await menu.goto(`${base}/r/${fixture.slug}?table=8`); await enterTableFixture(menu);
    await expect(menu.getByTestId('table-access-gate')).toHaveCount(0);
    await staff.goto(base + '/dashboard/tables');
    await expect(staff.getByRole('button', { name: 'Close Session', exact: true })).toHaveCount(0);
    await expect(staff.getByTestId('table-access-code')).toHaveCount(0);
    await expect(staff.getByTestId('table-8')).toContainText('Available');
    await expect(staff.getByTestId('bill-total')).toHaveCount(0);
    await menu.goto(`${base}/r/${fixture.slug}?table=7`); await enterTableFixture(menu);
    await menu.evaluate(({ id, productId }) => localStorage.setItem(`dsmenu-cart:v1:${id}:7`, JSON.stringify({ version: 1, restaurantId: id, tableNumber: 7, items: [{ productId, quantity: 1, note: '' }] })), fixture);
    for (const [locale, messages, width] of [['ar', ar, 320], ['he', he, 768], ['en', en, 1280]] as const) {
      await customer.addCookies([{ name: `dsmenu-language-${fixture.slug}`, value: locale, url: base }]); await menu.setViewportSize({ width, height: 900 });
      await menu.goto(`${base}/r/${fixture.slug}?table=7`); await enterTableFixture(menu);
      await expect(menu.getByTestId('my-order-button')).toHaveCount(0);
      const card = menu.locator(`[data-product-id="${fixture.productId}"]`).first();
      await expect(card.locator('del')).toBeVisible(); await expect(card.getByRole('button')).toHaveCount(1);
      await card.getByRole('button').click(); const dialog = menu.getByRole('dialog');
      await expect(dialog.locator('del')).toBeVisible(); await expect(dialog).toContainText('Extras');
      await expect(dialog.locator('input,textarea,button[type=submit]')).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: messages.Shopping.addToOrder, exact: false })).toHaveCount(0);
      await menu.keyboard.press('Escape'); await expect(menu.locator('html')).toHaveAttribute('dir', locale === 'en' ? 'ltr' : 'rtl');
      assert.equal(await menu.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await adminContext.addCookies([{ name: 'dsmenu-language', value: locale, url: base }]); await platform.goto(base + '/admin/restaurants');
      const adminCard = platform.getByTestId(`admin-restaurant-${fixture.slug}`); await expect(adminCard).toContainText(messages.Plans.MENU_ONLY); await expect(adminCard).toContainText('100.00');
    }
    await staff.goto(base + '/dashboard/service-calls');
    const orderCount = await Order.countDocuments({ restaurantId: fixture.id });
    await menu.getByRole('button', { name: en.Service.service, exact: true }).click();
    await expect(menu.getByTestId('customer-service-HELP')).toHaveCount(0);
    await expect(menu.getByTestId('customer-service-BILL')).toBeVisible();
    await menu.getByTestId('customer-service-WAITER').getByRole('button').click(); await expect(menu.getByRole('dialog')).toContainText(en.Service.sent);
    const serviceTable = await Table.findOne({ restaurantId: fixture.id, tableNumber: 7 }).orFail();
    for (const type of ['WAITER', 'BILL'] as const) {
      if (type === 'BILL') await menu.getByTestId('customer-service-BILL').getByRole('button').click();
      await expect.poll(async () => ServiceCall.countDocuments({ tableId: serviceTable._id, type, status: 'PENDING' })).toBe(1);
      const call = await ServiceCall.findOne({ tableId: serviceTable._id, type, status: 'PENDING' }).orFail();
      const serviceCard = staff.getByTestId(`service-call-${call._id}`);
      await expect(serviceCard).toBeVisible();
      await serviceCard.getByRole('button', { name: 'Acknowledge', exact: true }).click();
      await expect(menu.getByTestId(`customer-service-${type}`)).toContainText(en.Service.status.ACKNOWLEDGED);
      await serviceCard.getByRole('button', { name: 'Resolve', exact: true }).click();
      await expect(serviceCard).toHaveCount(0);
      await expect(menu.getByTestId(`customer-service-${type}`)).toContainText(en.Service.status.RESOLVED);
    }
    assert.equal(await Order.countDocuments({ restaurantId: fixture.id }), orderCount);
    await expect(menu.getByTestId('bill-total')).toHaveCount(0);
    await menu.keyboard.press('Escape');
    await menu.goto(`${base}/r/${fixture.slug}?mode=takeaway`); await expect(menu.getByText(en.Plans.takeawayDisabled, { exact: true })).toBeVisible();
    await expect(menu.locator('input[name=customerName]')).toHaveCount(0); await expect(menu.getByTestId('my-order-button')).toHaveCount(0);
    async function change(plan: 'MENU_ONLY' | 'ORDERING') {
      await platform.goto(base + '/admin/restaurants'); const card = platform.getByTestId(`admin-restaurant-${fixture.slug}`);
      await card.getByLabel(en.Plans.title, { exact: true }).selectOption(plan);
      platform.once('dialog', dialog => dialog.accept()); await card.getByRole('button', { name: en.Plans.save, exact: true }).click();
      await expect.poll(async () => (await Restaurant.findById(fixture.id).orFail()).plan).toBe(plan);
    }
    await change('ORDERING'); await menu.evaluate(() => localStorage.clear());
    await menu.goto(`${base}/r/${fixture.slug}?table=7`); await enterTableFixture(menu); await expect(menu.getByTestId('my-order-button')).toBeVisible();
    await menu.getByRole('button', { name: 'Add Plan Burger', exact: true }).first().click(); await menu.getByRole('dialog').getByRole('button', { name: /Add to My Order/ }).click();
    await menu.getByTestId('my-order-button').click(); await menu.getByTestId('send-order').click(); await expect(menu.getByTestId('order-success')).toBeVisible();
    await staff.goto(base + '/dashboard/orders'); await expect(staff.getByTestId('ordering-unavailable')).toHaveCount(0); await expect(staff.getByRole('main')).toContainText('Plan Burger');
    await menu.goto(`${base}/r/${fixture.slug}?mode=takeaway`); await expect(menu.getByText(en.Plans.takeawayDisabled, { exact: true })).toHaveCount(0);
    const before = await Order.find({ restaurantId: fixture.id }).lean(); await change('MENU_ONLY');
    await menu.goto(`${base}/r/${fixture.slug}?table=7`); await enterTableFixture(menu); await expect(menu.getByTestId('my-order-button')).toHaveCount(0);
    await staff.goto(base + '/dashboard/orders'); await expect(staff.getByTestId('ordering-unavailable')).toBeVisible();
    assert.deepEqual(await Order.find({ restaurantId: fixture.id }).lean(), before);
    console.log('PASS: menu-only platform creation, plan metadata, owner navigation/QR, stale cart suppression, informational options/discounts, services, upgrade ordering and downgrade preservation, AR/HE/EN and RTL/LTR.');
  } finally { await browser.close(); }
}
