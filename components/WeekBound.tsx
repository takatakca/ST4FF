// The weeks can be browsed 52 back. At that limit the screen says so instead of offering a link that stays put.
import { pick, type Lang } from '@/lib/core/i18n';

export const WEEKS_BACK = 52;

export function WeekBound({ lang, offset }: { lang: Lang; offset: number }) {
  if (offset > -WEEKS_BACK) return null;
  return <p className="muted small" role="note">{pick(lang, 'Limite d’affichage : 52 semaines en arrière. Les semaines plus anciennes ne se montrent pas ici.', 'Display limit: 52 weeks back. Older weeks are not shown here.')}</p>;
}
