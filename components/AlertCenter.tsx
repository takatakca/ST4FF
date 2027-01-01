import { pick, type Lang } from '@/lib/core/i18n';
import { matches, param, type Query } from '@/lib/domain/search';
import { ListTools } from './ListTools';
import { dayLabel, duration, goneName, plain } from '@/lib/domain/format';
import { channels, getWatch, listEntries, type ChannelState, type Kind } from '@/lib/domain/journal';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Card, Empty } from './ui';
import { Badge } from './Badge';

// VIP screens under Alerts: the log (what was detected, seen or not) and where alerts go.
export const kindLabel = (lang: Lang, k: Kind) => ({
  open: pick(lang, 'Quart non fermé', 'Shift left open'), late: pick(lang, 'Retard', 'Late'),
  break: pick(lang, 'Pause à vérifier', 'Break to check'), employee: pick(lang, 'Employé modifié', 'Employee changed'), reminder: pick(lang, 'Rappel de quart', 'Shift reminder'), onboarding: pick(lang, 'Intégration d’un employé', 'Employee onboarding'),
})[k];

const changeLabel = (lang: Lang, c: string | null) => (c === 'CREATE' ? pick(lang, 'ajouté', 'added') : c === 'DELETE' ? pick(lang, 'retiré', 'removed') : pick(lang, 'modifié', 'updated'));

const SHOWN = 100;

export async function AlertLog({ merchantId, lang, names, query, stamp }: { merchantId: string; lang: Lang; names: Map<string, string>; query?: Query; stamp: string }) {
  const list = await listEntries(merchantId);
  const unseen = list.filter((e) => !e.seenAt).length;
  const q = param(query, 'q'); const kind = param(query, 'kind'); const state = param(query, 'state');
  const found = list.filter((e) => (!kind || e.kind === kind) && (state !== 'new' || !e.seenAt) && matches(q, names.get(e.employeeId) ?? goneName(lang, e.employeeId)));
  return (
    <>
    {list.length > 0 && <ListTools lang={lang} path="/app/alerts" q={q} placeholder={pick(lang, 'Nom de l’employé', 'Employee name')} found={found.length} total={list.length} choices={[
      { name: 'kind', label: pick(lang, 'Alerte', 'Alert'), value: kind, options: [['', pick(lang, 'Toutes', 'All')], ...(['open', 'late', 'break', 'employee'] as const).map((k): [string, string] => [k, kindLabel(lang, k)])] },
      { name: 'state', label: pick(lang, 'État', 'State'), value: state, options: [['', pick(lang, 'Toutes', 'All')], ['new', pick(lang, 'À voir', 'New')]] },
    ]} />}
    <Card title={pick(lang, 'Journal des alertes', 'Alert log')} icon="log" right={<Badge tone={unseen ? 'warn' : 'ok'}>{pick(lang, `${unseen} à voir`, `${unseen} new`)}</Badge>}
      sub={pick(lang, 'Gardé 90 jours. Rempli par la vérification automatique, le bouton ci-dessous et les changements d’employés reçus de Clover.', 'Kept 90 days. Filled by the scheduled check, the button below and employee changes received from Clover.')}>
      <RemoveButton screen={stamp} lang={lang} done="verifie" url="/api/staff/alerts" method="POST" label={pick(lang, 'Vérifier maintenant', 'Check now')} />
      {list.length === 0 ? <Empty icon="check">{pick(lang, 'Aucune alerte enregistrée. « Vérifier maintenant » en cherche.', 'No alert recorded. “Check now” looks for some.')}</Empty> : found.length === 0 ? <Empty icon="check">{pick(lang, 'Aucun résultat.', 'No result.')}</Empty> : (
        <><div className="table-wrap"><table><tbody>{found.slice(0, SHOWN).map((e) => <tr key={e.id}>
            <td style={{ overflowWrap: 'anywhere' }}><Badge tone={e.kind === 'open' ? 'stop' : e.kind === 'employee' ? 'brand' : 'warn'}>{kindLabel(lang, e.kind)}</Badge><div className="muted small">{dayLabel(lang, e.date)} · {names.get(e.employeeId) ?? goneName(lang, e.employeeId)} · {e.kind === 'employee' ? changeLabel(lang, e.change) : e.minutes === null ? '—' : duration(lang, e.minutes)}</div></td>
            <td className="right">{e.seenAt ? <span className="muted small">{pick(lang, 'Vue', 'Seen')}</span> : <RemoveButton screen={stamp} lang={lang} done="vue" url={`/api/staff/alerts?seen=${encodeURIComponent(e.id)}`} method="POST" label={pick(lang, 'Marquer vue', 'Mark seen')} />}</td>
          </tr>)}</tbody></table></div>{found.length > SHOWN && <p className="muted small">{pick(lang, `Les ${SHOWN} plus récentes sur ${plain(lang, found.length)} sont affichées.`, `Showing the ${SHOWN} most recent of ${plain(lang, found.length)}.`)}</p>}</>
      )}
    </Card>
    </>
  );
}

export async function AlertSettings({ merchantId, lang, stamp }: { merchantId: string; lang: Lang; stamp: string }) {
  const [watch, list] = await Promise.all([getWatch(merchantId), channels(merchantId)]);
  const yesNo = [{ value: '1', label: pick(lang, 'Oui', 'Yes') }, { value: '0', label: pick(lang, 'Non', 'No') }];
  const name = { screen: pick(lang, 'Cet écran', 'This screen'), suite: pick(lang, 'Suite TAKATAK (nombres seulement)', 'TAKATAK Suite (counts only)'), email: pick(lang, 'Courriel', 'E-mail'), sms: pick(lang, 'Texto', 'SMS') };
  const state: Record<ChannelState, [string, 'ok' | 'plain' | 'warn']> = { active: [pick(lang, 'Actif', 'On'), 'ok'], off: [pick(lang, 'Désactivé', 'Off'), 'plain'], missing: [pick(lang, 'Non branché', 'Not connected'), 'warn'] };
  return (
    <>
      <Card title={pick(lang, 'Quoi surveiller', 'What to watch')} icon="target">
        <ApiForm action="/api/staff/alerts" extra={{ forMerchant: stamp }} method="PUT" fields={(Object.keys(watch) as Array<keyof typeof watch>).map((k) => ({ name: k, label: kindLabel(lang, k), type: 'select' as const, options: yesNo, defaultValue: watch[k] ? '1' : '0' }))}
          submit={pick(lang, 'Enregistrer', 'Save')} done={pick(lang, 'Réglages enregistrés.', 'Settings saved.')} />
      </Card>
      <Card title={pick(lang, 'Où vont les alertes', 'Where alerts go')} icon="megaphone" sub={pick(lang, 'Aucun fournisseur de courriel ou de texto n’est branché : rien n’est envoyé par ces voies.', 'No e-mail or SMS provider is connected: nothing is sent that way.')}>
        <div className="table-wrap"><table><tbody>{list.map((c) => <tr key={c.key}><td>{name[c.key]}</td><td className="right"><Badge tone={state[c.state][1]}>{state[c.state][0]}</Badge></td></tr>)}</tbody></table></div>
      </Card>
    </>
  );
}
