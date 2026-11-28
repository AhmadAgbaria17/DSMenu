'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { restaurantPlans, monthlyPlanPrices, type RestaurantPlan } from '@/lib/plans';
import { formatMoney } from '@/lib/money';

export function PlanChoices() {
  const t = useTranslations('Plans'); const locale = useLocale();
  return <fieldset className="space-y-3 sm:col-span-2"><legend className="mb-3 text-xl font-bold">{t('choose')}</legend>{restaurantPlans.map(plan => <label key={plan} className="flex cursor-pointer items-start gap-3 rounded-xl border p-4"><input className="mt-1 size-5" type="radio" name="plan" value={plan} required /><span><strong className="block">{t(plan)} — <bdi>{formatMoney(monthlyPlanPrices[plan], locale)}</bdi> {t('perMonth')}</strong><span className="mt-2 block text-sm text-stone-600">{t(`${plan}Hint`)}</span></span></label>)}</fieldset>;
}
export function RestaurantPlanControl({ id, plan }: { id: string; plan: RestaurantPlan }) {
  const t = useTranslations('Plans'); const locale = useLocale(); const router = useRouter();
  const [selected, setSelected] = useState(plan); const [pending, setPending] = useState(false); const [error, setError] = useState(false);
  async function save() {
    if (pending || selected === plan || !window.confirm(t('confirm'))) return;
    setPending(true); setError(false);
    try {
      const response = await fetch(`/api/admin/restaurants/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: selected }) });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch { setError(true); } finally { setPending(false); }
  }
  return <div className="min-w-0 max-w-full space-y-3" aria-busy={pending}><p className="font-bold">{t('current')}: {t(plan)}</p><p><bdi>{formatMoney(monthlyPlanPrices[plan], locale)}</bdi> {t('perMonth')}</p><label className="block">{t('title')}<select aria-label={t('title')} value={selected} onChange={event => setSelected(event.target.value as RestaurantPlan)} disabled={pending} className="mt-2 block min-h-12 w-full min-w-0 rounded-xl border px-3">{restaurantPlans.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label><button type="button" disabled={pending || selected === plan} onClick={() => void save()} className="min-h-12 rounded-full border px-5 font-bold disabled:opacity-50">{t('save')}</button>{error && <p role="alert">{t('failed')}</p>}</div>;
}
