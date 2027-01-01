// « All locations » or one of them, as links that keep the rest of the address.
import { pick, type Lang } from '@/lib/core/i18n';

export function PlaceTabs({ lang, list, current, path, keep = {} }: { lang: Lang; list: Array<{ id: string; name: string }>; current: string; path: string; keep?: Record<string, string> }) {
  if (!list.length) return null;
  const to = (id: string) => { const q = new URLSearchParams({ ...keep, ...(id ? { location: id } : {}) }).toString(); return q ? `${path}?${q}` : path; };
  return (
    <div className="row no-print" role="group" aria-label={pick(lang, 'Emplacement', 'Location')} style={{ marginBottom: 12 }}>
      {[{ id: '', name: pick(lang, 'Tous les emplacements', 'All locations') }, ...list].map((l) => <a key={l.id} className={`btn${current === l.id ? '' : ' ghost'}`} aria-current={current === l.id ? 'true' : undefined} href={to(l.id)}>{l.name}</a>)}
    </div>
  );
}
