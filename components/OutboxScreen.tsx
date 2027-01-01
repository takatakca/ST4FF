import { RemoveButton } from './RemoveButton';
import { pick, type Lang } from '@/lib/core/i18n';
import { matches, param, type Query } from '@/lib/domain/search';
import { ListTools } from './ListTools';
import { dayLabel, goneName, plain } from '@/lib/domain/format';
import { listOutbox, type State } from '@/lib/domain/outbox';
import { kindLabel } from './AlertCenter';
import { Banner, Card, Empty, Stat } from './ui';
import { Badge } from './Badge';

const SHOWN = 100;

export async function OutboxScreen({ merchantId, lang, names, query, stamp }: { merchantId: string; lang: Lang; names: Map<string, string>; query?: Query; stamp: string }) {
  const list = await listOutbox(merchantId);
  const label: Record<State, [string, 'plain' | 'warn' | 'stop' | 'ok']> = { pending: [pick(lang, 'En attente', 'Waiting'), 'warn'], failed: [pick(lang, 'Échec', 'Failed'), 'stop'], sent: [pick(lang, 'Envoyée', 'Sent'), 'ok'], cancelled: [pick(lang, 'Annulée', 'Cancelled'), 'plain'] };
  const q = param(query, 'q'); const state = param(query, 'state');
  const found = list.filter((i) => (!state || i.state === state) && matches(q, names.get(i.employeeId) ?? goneName(lang, i.employeeId), kindLabel(lang, i.kind)));
  return (
    <>
      <Banner tone="warn">{pick(lang, 'Non branché : aucun fournisseur de courriel ou de texto n’est choisi. Rien ne sort de l’application.', 'Not connected: no e-mail or SMS provider is chosen. Nothing leaves the app.')}</Banner>
      <div className="grid">{(Object.keys(label) as State[]).map((s) => <Stat key={s} label={label[s][0]} value={list.filter((i) => i.state === s).length} />)}</div>
      {list.length > 0 && <ListTools lang={lang} path="/app/outbox" q={q} placeholder={pick(lang, 'Nom ou alerte', 'Name or alert')} found={found.length} total={list.length} choices={[{ name: 'state', label: pick(lang, 'État', 'State'), value: state, options: [['', pick(lang, 'Tous', 'All')], ...(Object.keys(label) as State[]).map((s): [string, string] => [s, label[s][0]])] }]} />}
      <Card title={pick(lang, 'File d’envoi', 'Outbox')} icon="megaphone" sub={pick(lang, 'Les alertes du journal et les rappels de quart y entrent. Gardée 90 jours.', 'Alerts of the log and shift reminders enter it. Kept 90 days.')}>
        {list.length === 0 ? <Empty icon="check">{pick(lang, 'La file est vide. Elle se remplit avec les alertes du journal.', 'The queue is empty. It fills with the alerts of the log.')}</Empty> : found.length === 0 ? <Empty icon="check">{pick(lang, 'Aucun résultat.', 'No result.')}</Empty> : (
          <><ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{found.slice(0, SHOWN).map((i) => <li key={i.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
            <div style={{ flex: '1 1 160px', minWidth: 0 , overflowWrap: 'anywhere' }}>{kindLabel(lang, i.kind)}<div className="muted small">{dayLabel(lang, i.date)} · {names.get(i.employeeId) ?? goneName(lang, i.employeeId)}</div></div>
            <div style={{ flex: '0 1 auto' }}><Badge tone={label[i.state][1]}>{label[i.state][0]}</Badge>{i.reason === 'not_connected' && <div className="muted small">{pick(lang, 'Aucune voie branchée', 'No channel connected')}</div>}{i.attempts > 0 && <div className="muted small">{pick(lang, 'Essais : ', 'Tries: ')}{i.attempts}</div>}</div>
            {(i.state === 'pending' || i.state === 'failed') && <div className="row" style={{ marginLeft: 'auto' }}><RemoveButton screen={stamp} lang={lang} done="essai" who={i.employeeId} url={`/api/staff/outbox?do=retry&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Réessayer', 'Retry')} /><RemoveButton screen={stamp} lang={lang} done="envoi" who={i.employeeId} confirm={pick(lang, `Annuler l’envoi « ${kindLabel(lang, i.kind)} » de ${names.get(i.employeeId) ?? goneName(lang, i.employeeId)}, ${dayLabel(lang, i.date)} ?`, `Cancel the “${kindLabel(lang, i.kind)}” send for ${names.get(i.employeeId) ?? goneName(lang, i.employeeId)}, ${dayLabel(lang, i.date)}?`)} url={`/api/staff/outbox?do=cancel&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Annuler', 'Cancel')} /></div>}
          </li>)}</ul>{found.length > SHOWN && <p className="muted small">{pick(lang, `Les ${SHOWN} plus récentes sur ${plain(lang, found.length)} sont affichées ; les totaux les comptent toutes.`, `Showing the ${SHOWN} most recent of ${plain(lang, found.length)}; the totals count them all.`)}</p>}</>
        )}
      </Card>
    </>
  );
}
