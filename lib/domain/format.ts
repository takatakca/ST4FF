// What a person reads on ST4FF screens: decimals, days and Clover's standard role names in their language.
import type { Lang } from '../core/i18n';

const locale = (lang: Lang) => (lang === 'en' ? 'en-CA' : 'fr-CA');

export const num = (lang: Lang, n: number, digits = 1) => n.toLocaleString(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "2026-12-31" → "jeu. 31 déc." / "Thu, Dec 31". */
export const dayLabel = (lang: Lang, date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const ROLE: Record<string, [string, string]> = { admin: ['Administrateur', 'Admin'], manager: ['Gérant', 'Manager'], employee: ['Employé', 'Employee'], owner: ['Propriétaire', 'Owner'] };
/** Clover's standard roles are translated; a role the merchant named is shown as it is. */
export const roleName = (lang: Lang, role: string | null) => (role ? ROLE[role.toLowerCase()]?.[lang === 'en' ? 1 : 0] ?? role : '—');
