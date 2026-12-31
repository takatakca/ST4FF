// What a person reads on ST4FF screens: decimals, days and Clover's standard role names in their language.
import type { Lang } from '../core/i18n';

const locale = (lang: Lang) => (lang === 'en' ? 'en-CA' : 'fr-CA');

export const num = (lang: Lang, n: number, digits = 1) => n.toLocaleString(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "2026-12-31" → "jeu. 31 déc." / "Thu, Dec 31". */
export const dayLabel = (lang: Lang, date: string, long = false) => {
  const text = new Date(`${date}T12:00:00Z`).toLocaleDateString(locale(lang), { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
  // French writes the first of the month "1er".
  return lang === 'fr' && date.endsWith('-01') ? text.replace(/(^| )1(?= )/, '$11er') : text;
};

/** 117 → "1 h 57", 45 → "45 min". */
export const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`);

const ROLE: Record<string, [string, string]> = { admin: ['Administrateur', 'Admin'], manager: ['Gérant', 'Manager'], employee: ['Employé', 'Employee'], owner: ['Propriétaire', 'Owner'] };
/** Clover's standard roles are translated; a role the merchant named is shown as it is. */
export const roleName = (lang: Lang, role: string | null) => (role ? ROLE[role.toLowerCase()]?.[lang === 'en' ? 1 : 0] ?? role : '—');
