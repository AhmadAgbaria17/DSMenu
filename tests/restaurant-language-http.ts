import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Restaurant, Table } from '../src/models';
import { AuthClient } from './staff-http';

export async function runRestaurantLanguageChecks(base: string, fixture: { email: string; password: string }) {
  const admin = new AuthClient(base); await admin.login(fixture.email, fixture.password);
  const input = { name: 'Language Restaurant', ownerName: 'Language Owner', password: fixture.password };
  const create = (data: unknown) => admin.request('/api/admin/restaurants', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  for (const defaultLanguage of [undefined, null, 'fr', 'Hebrew']) assert.equal((await create({ ...input, slug: 'invalid-language', ownerEmail: 'invalid@language.local', plan: 'ORDERING', defaultLanguage })).status, 400);
  assert.equal((await create({ ...input, slug: 'invalid-language', ownerEmail: 'invalid@language.local', plan: 'ORDERING', defaultLanguage: 'en', enabledLanguages: ['ar', 'he'] })).status, 400);
  for (const plan of ['MENU_ONLY', 'ORDERING']) for (const language of ['ar', 'he', 'en']) {
    const slug = `language-${plan.toLowerCase().replace('_', '-')}-${language}`;
    const response = await create({ ...input, slug, ownerEmail: `${slug}@language.local`, plan, defaultLanguage: language }); assert.equal(response.status, 201);
    const restaurant = await Restaurant.findOne({ slug }).orFail(); assert.equal(restaurant.defaultLanguage, language);
    await Table.create({ restaurantId: restaurant._id, tableNumber: 7 });
    for (const suffix of ['', '?table=7', '?mode=takeaway']) {
      const html = await (await fetch(`${base}/r/${slug}${suffix}`, { headers: { cookie: 'dsmenu-language=ar', 'x-dsmenu-restaurant': 'salt' } })).text();
      assert.match(html, new RegExp(`lang="${language}" dir="${language === 'en' ? 'ltr' : 'rtl'}"`));
    }
    const preferred = await (await fetch(`${base}/r/${slug}`, { headers: { cookie: `dsmenu-language-${slug}=en` } })).text(); assert.match(preferred, /lang="en" dir="ltr"/);
  }
  assert.match(await (await fetch(base + '/r/%6canguage-ordering-he')).text(), /lang="he" dir="rtl"/);
  const slug = 'language-ordering-he';
  const manifest = JSON.parse(await readFile('.next/server/server-reference-manifest.json', 'utf8')) as { node: Record<string, { exportedName?: string }> };
  const action = Object.entries(manifest.node).find(([, entry]) => entry.exportedName === 'setLanguage')![0];
  const switched = await fetch(`${base}/r/${slug}`, { method: 'POST', headers: { Origin: base, 'Next-Action': action, 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(['en']) });
  assert.equal(switched.status, 200); await switched.text();
  const cookie = switched.headers.get('set-cookie')!; assert.match(cookie, /dsmenu-language-language-ordering-he=en/); assert.match(cookie, /httponly/i); assert.match(cookie, /samesite=lax/i); assert.match(cookie, /secure/i);
  const other = await (await fetch(`${base}/r/language-menu-only-he`, { headers: { cookie: cookie.split(';')[0] } })).text(); assert.match(other, /lang="he" dir="rtl"/);
  await Restaurant.updateOne({ slug }, { $set: { enabledLanguages: ['he', 'en'] } });
  const disabled = await (await fetch(`${base}/r/${slug}`, { headers: { cookie: `dsmenu-language-${slug}=ar` } })).text(); assert.match(disabled, /lang="he" dir="rtl"/);
  const rejected = await fetch(`${base}/r/${slug}`, { method: 'POST', headers: { Origin: base, 'Next-Action': action, 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(['ar']) });
  assert.equal(rejected.status, 500); assert.equal(rejected.headers.get('set-cookie'), null); await rejected.text();
  const legacy = await Restaurant.findOne({ slug: 'language-ordering-ar' }).orFail();
  await Restaurant.collection.updateOne({ _id: legacy._id }, { $unset: { defaultLanguage: '' } });
  assert.match(await (await fetch(`${base}/r/${legacy.slug}`)).text(), /lang="ar" dir="rtl"/);
  const owner = new AuthClient(base); await owner.login(`${legacy.slug}@language.local`, fixture.password);
  const menu = await (await owner.request('/api/dashboard/menu')).json(); assert.equal(menu.restaurant.defaultLanguage, 'ar');
  const fields = ['name', 'description', 'phone', 'whatsapp', 'address', 'googleMapsUrl', 'instagramUrl', 'primaryColor'];
  assert.equal((await owner.request('/api/dashboard/settings', { method: 'PATCH', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(fields.map(field => [field, menu.restaurant[field]]))) })).status, 200);
  assert.equal((await Restaurant.findById(legacy._id).lean().orFail()).defaultLanguage, 'ar');
  assert.match(await (await fetch(base + '/login', { headers: { cookie: 'dsmenu-language=en', 'x-dsmenu-restaurant': slug } })).text(), /lang="en" dir="ltr"/);
  console.log('PASS: default language creation/validation, both plans, first SSR/table/takeaway direction, scoped cookie actions, disabled language rejection, tenant/header isolation, legacy fallback and settings persistence.');
}
