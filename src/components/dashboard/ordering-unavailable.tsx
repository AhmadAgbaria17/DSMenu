import { getTranslations } from 'next-intl/server';
export async function OrderingUnavailable() {
  const t = await getTranslations('Plans');
  return <p role="status" className="rounded-2xl border bg-white p-6 text-lg" data-testid="ordering-unavailable">{t('disabled')}</p>;
}
