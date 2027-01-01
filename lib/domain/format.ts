// What a person reads on ST4FF screens: decimals, days and Clover's standard role names in their language.
import type { Lang } from '../core/i18n';

const locale = (lang: Lang) => (lang === 'en' ? 'en-CA' : 'fr-CA');

export const num = (lang: Lang, n: number, digits = 1) => n.toLocaleString(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A number as typed in the settings (37.5), with the language's decimal mark and no forced decimals. */
export const plain = (lang: Lang, n: number) => n.toLocaleString(locale(lang));

/** "2026-12-31" → "jeu. 31 déc." / "Thu, Dec 31". */
export const dayLabel = (lang: Lang, date: string, long = false) => {
  const text = new Date(`${date}T12:00:00Z`).toLocaleDateString(locale(lang), { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
  // French writes the first of the month "1er".
  return lang === 'fr' && date.endsWith('-01') ? text.replace(/(^| )1(?= )/, '$11er') : text;
};

/** 117 → "1 h 57" (FR) or "1h 57m" (EN); 45 → "45 min". */
export const duration = (lang: Lang, minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60); const m = minutes % 60;
  return lang === 'en' ? `${h}h${m ? ` ${m}m` : ''}` : `${h} h ${String(m).padStart(2, '0')}`;
};

const ROLE: Record<string, [string, string]> = { admin: ['Administrateur', 'Admin'], manager: ['Gérant', 'Manager'], employee: ['Employé', 'Employee'], owner: ['Propriétaire', 'Owner'] };
/** Clover's standard roles are translated; a role the merchant named is shown as it is. */
export const roleName = (lang: Lang, role: string | null) => (role ? ROLE[role.toLowerCase()]?.[lang === 'en' ? 1 : 0] ?? role : '—');

/** Someone no longer in Clover: a readable label instead of the raw identifier (the name is not ours to keep showing). */
export const goneName = (lang: Lang, id: string) => (lang === 'en' ? `Former employee (#${id.slice(-4)})` : `Employé retiré (#${id.slice(-4)})`);

/** Who a name belongs to when the employee list could not be read: nobody is called « removed » on a guess. */
export const nameless = (lang: Lang, id: string) => (lang === 'en' ? `Employee (#${id.slice(-4)})` : `Employé (#${id.slice(-4)})`);
export const missingName = (lang: Lang, id: string, read: boolean) => (read ? goneName(lang, id) : nameless(lang, id));
