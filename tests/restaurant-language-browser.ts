import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { Restaurant } from '../src/models';

export async function runRestaurantLanguageBrowserChecks(base: string, fixture: { email: string; password: string }) {
  const browser = await chromium.launch();
  const staff = await browser.newContext(); const customer = await browser.newContext();
  const page = await staff.newPage(); const menu = await customer.newPage();
  try {
    await page.goto(base + '/login'); await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(fixture.email); await page.getByLabel('Password', { exact: true }).fill(fixture.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click(); await expect(page).toHaveURL(base + '/admin');
    for (const language of ['he', 'en', 'ar']) {
      const slug = `browser-language-${language}`;
      await page.goto(base + '/admin/restaurants/new');
      const select = page.getByRole('combobox', { name: 'Default language', exact: true }); await expect(select).toHaveValue('ar');
      await expect(select.locator('option')).toHaveCount(3); await select.selectOption(language);
      await page.getByLabel('Restaurant name', { exact: true }).fill('Cafe ' + language);
      await page.getByLabel('Slug', { exact: true }).fill(slug);
      await page.getByLabel('Owner name', { exact: true }).fill('Owner');
      await page.getByLabel('Owner email', { exact: true }).fill(`${slug}@language.local`);
      await page.getByLabel('Temporary password', { exact: true }).fill(fixture.password);
      await page.locator(`input[name=plan][value=${language === 'he' ? 'MENU_ONLY' : 'ORDERING'}]`).check();
      await page.getByRole('button', { name: 'Create', exact: true }).click();
      await expect(page.getByRole('status')).toContainText('Restaurant and owner created successfully');
      assert.equal((await Restaurant.findOne({ slug }).orFail()).defaultLanguage, language);
      await menu.goto(`${base}/r/${slug}`);
      await expect(menu.locator('html')).toHaveAttribute('lang', language);
      await expect(menu.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
      await menu.getByRole('button', { name: 'English', exact: true }).click();
      await expect(menu.locator('html')).toHaveAttribute('lang', 'en');
      await menu.reload(); await expect(menu.locator('html')).toHaveAttribute('dir', 'ltr');
      const cookie = (await customer.cookies()).find(c => c.name === `dsmenu-language-${slug}`)!;
      assert.equal(cookie.value, 'en'); assert.equal(cookie.httpOnly, true);
    }
    await menu.goto(base + '/r/browser-language-he'); await expect(menu.locator('html')).toHaveAttribute('lang', 'en');
    await menu.getByRole('button', { name: 'العربية', exact: true }).click(); await expect(menu.locator('html')).toHaveAttribute('lang', 'ar');
    await menu.goto(base + '/r/browser-language-en?mode=takeaway'); await expect(menu.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto(base + '/admin'); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByRole('button', { name: 'Log out', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill('browser-language-he@language.local');
    await page.getByLabel('Password', { exact: true }).fill(fixture.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click(); await expect(page).toHaveURL(base + '/dashboard');
    await page.goto(base + '/dashboard/settings'); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('main')).toContainText('Hebrew');
    await page.goto(base + '/dashboard'); await page.locator('a[href="/r/browser-language-he"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    await page.locator('header a[href="/"]').click(); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    console.log('PASS: Super Admin selects AR/HE/EN, Hebrew MENU_ONLY and English ORDERING first renders, scoped switch/refresh/cross-restaurant preferences, takeaway, settings display and independent staff locale.');
  } finally { await browser.close(); }
}
