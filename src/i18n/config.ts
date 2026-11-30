import type { Language, LocalizedName } from '@/types/domain';
import { languageSchema } from '@/lib/validators/common';
import { languages } from '@/types/domain';

export const defaultLanguage: Language = 'ar';
export const localeCookie = 'dsmenu-language';
export function restaurantLocaleCookie(slug: string) { return `${localeCookie}-${slug}`; }
export function restaurantLanguages(value: { defaultLanguage?: unknown; enabledLanguages?: unknown }) {
  const enabledLanguages = languages.filter(language => Array.isArray(value.enabledLanguages) && value.enabledLanguages.includes(language));
  const enabled = enabledLanguages.length ? enabledLanguages : [...languages];
  const preferred = resolveLanguage(typeof value.defaultLanguage === 'string' ? value.defaultLanguage : undefined);
  return { enabledLanguages: enabled, defaultLanguage: enabled.includes(preferred) ? preferred : enabled[0] };
}
export function customerLanguage(preference: string | undefined, settings: ReturnType<typeof restaurantLanguages>): Language {
  const parsed = languageSchema.safeParse(preference);
  return parsed.success && settings.enabledLanguages.includes(parsed.data) ? parsed.data : settings.defaultLanguage;
}
export function resolveLanguage(value?: string): Language {
  const parsed = languageSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultLanguage;
}
export function direction(language: string) { return language === 'en' ? 'ltr' : 'rtl'; }
export function localizedName(value: LocalizedName, language: string) {
  return (language === 'he' ? value.nameHe : language === 'en' ? value.nameEn : value.nameAr) || value.nameAr;
}
