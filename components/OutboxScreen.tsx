import { pick, type Lang } from '@/lib/core/i18n';
import { dayLabel } from '@/lib/domain/format';
import { listOutbox, type State } from '@/lib/domain/outbox';
import { kindLabel } from './AlertCenter';
import { RevokeButton } from './RevokeButton';
import { Badge, Banner, Card, Empty, Stat } from './ui';

const SHOWN = 100;

export async function OutboxScreen({ merchantId, lang, names }: { merchantId: string; lang: Lang; names: Map<string, string> }) {
  const list = await listOutbox(merchantId);
  const label: Record<State, [string, 'plain' | 'warn' | 'stop' | 'ok']> = { pending: [pick(lang, 'En attente', 'Waiting'), 'warn'], failed: [pick(lang, 'Échec', 'Failed'), 'stop'], sent: [pick(lang, 'Envoyée', 'Sent'), 'ok'], cancelled: [pick(lang, 'Annulée', 'Cancelled'), 'plain'] };
  return (
    <>
      <Banner tone="warn">{pick(lang, 'Non branché : aucun fournisseur de courriel ou de texto n’est choisi. Rien ne sort de l’application.', 'Not connected: no e-mail or SMS provider is chosen. Nothing leaves the app.')}</Banner>
      <div className="grid">{(Object.keys(label) as State[]).map((s) => <Stat key={s} label={label[s][0]} value={list.filter((i) => i.state === s).length} />)}</div>
      <Card title={pick(lang, 'File d’envoi', 'Outbox')} icon="megaphone" sub={pick(lang, 'Chaque alerte du journal y entre. Gardée 90 jours.', 'Every alert of the log enters it. Kept 90 days.')}>
        {list.length === 0 ? <Empty icon="check">{pick(lang, 'La file est vide.', 'The queue is empty.')}</Empty> : (
          <><ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{list.slice(0, SHOWN).map((i) => <li key={i.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
            <div style={{ flex: '1 1 160px', minWidth: 0 , overflowWrap: 'anywhere' }}>{kindLabel(lang, i.kind)}<div className="muted small">{dayLabel(lang, i.date)} · {names.get(i.employeeId) ?? i.employeeId}</div></div>
            <div style={{ flex: '0 1 auto' }}><Badge tone={label[i.state][1]}>{label[i.state][0]}</Badge>{i.reason === 'not_connected' && <div className="muted small">{pick(lang, 'Aucune voie branchée', 'No channel connected')}</div>}{i.attempts > 0 && <div className="muted small">{pick(lang, 'Essais : ', 'Tries: ')}{i.attempts}</div>}</div>
            {(i.state === 'pending' || i.state === 'failed') && <div className="row" style={{ marginLeft: 'auto' }}><RevokeButton url={`/api/staff/outbox?do=retry&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Réessayer', 'Retry')} /><RevokeButton url={`/api/staff/outbox?do=cancel&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Annuler', 'Cancel')} /></div>}
          </li>)}</ul>{list.length > SHOWN && <p className="muted small">{pick(lang, `Les ${SHOWN} plus récentes sur ${list.length} sont affichées ; les totaux les comptent toutes.`, `Showing the ${SHOWN} most recent of ${list.length}; the totals count them all.`)}</p>}</>
        )}
      </Card>
    </>
  );
}
