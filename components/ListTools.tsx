// Search and filters for a long list (a plain GET form: it works without script and the address can be kept).
import { CutNotice } from './CutNotice';
import { plain } from '@/lib/domain/format';
import { pick, type Lang } from '@/lib/core/i18n';

export interface Choice { name: string; label: string; value: string; options: Array<[string, string]> }

export function ListTools({ lang, path, q, placeholder, choices = [], keep = {}, found, total }: {
  lang: Lang; path: string; q: string; placeholder: string; choices?: Choice[]; keep?: Record<string, string>; found: number; total: number;
}) {
  const active = q !== '' || choices.some((c) => c.value !== '');
  const rest = new URLSearchParams(keep).toString();
  return (
    <div className="no-print" style={{ marginBottom: 16 }}>
      <CutNotice lang={lang} rules={{ q: { max: 60 } }}><form method="get" action={path} role="search" className="api-form">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <div className="row">
          <div className="field"><label htmlFor="q">{pick(lang, 'Recherche', 'Search')}</label><input id="q" name="q" type="search" defaultValue={q} placeholder={placeholder} /></div>
          {choices.map((c) => (
            <div className="field" key={c.name}><label htmlFor={c.name}>{c.label}</label><select id={c.name} name={c.name} defaultValue={c.value}>{c.options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></div>
          ))}
          <button type="submit">{pick(lang, 'Chercher', 'Search')}</button>
        </div>
      </form></CutNotice>
      {active && (
        <p className="muted small" role="status">{pick(lang, `${plain(lang, found)} résultat${found > 1 ? 's' : ''} sur ${plain(lang, total)}`, `${plain(lang, found)} of ${plain(lang, total)} ${total === 1 ? 'result' : 'results'}`)} · <a href={rest ? `${path}?${rest}` : path}>{pick(lang, 'Tout afficher', 'Show all')}</a></p>
      )}
    </div>
  );
}
