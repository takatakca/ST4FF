import { pick, type Lang } from '@/lib/core/i18n';
import { listOutbox, type State } from '@/lib/domain/outbox';
import { kindLabel } from './AlertCenter';
import { RevokeButton } from './RevokeButton';
import { Badge, Banner, Card, Empty, Stat } from './ui';

export async function OutboxScreen({ merchantId, lang, names }: { merchantId: string; lang: Lang; names: Map<string, string> }) {
  const list = await listOutbox(merchantId);
  const label: Record<State, [string, 'plain' | 'warn' | 'stop' | 'ok']> = { pending: [pick(lang, 'En attente', 'Waiting'), 'warn'], failed: [pick(lang, 'Échec', 'Failed'), 'stop'], sent: [pick(lang, 'Envoyée', 'Sent'), 'ok'], cancelled: [pick(lang, 'Annulée', 'Cancelled'), 'plain'] };
  return (
    <>
      <Banner tone="warn">{pick(lang, 'Non branché : aucun fournisseur de courriel ou de texto n’est choisi. Rien ne sort de l’application.', 'Not connected: no e-mail or SMS provider is chosen. Nothing leaves the app.')}</Banner>
      <div className="grid">{(Object.keys(label) as State[]).map((s) => <Stat key={s} label={label[s][0]} value={list.filter((i) => i.state === s).length} />)}</div>
      <Card title={pick(lang, 'File d’envoi', 'Outbox')} icon="megaphone" sub={pick(lang, 'Chaque alerte du journal y entre. Gardée 90 jours.', 'Every alert of the log enters it. Kept 90 days.')}>
        {list.length === 0 ? <Empty icon="check">{pick(lang, 'La file est vide.', 'The queue is empty.')}</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>{pick(lang, 'Employé', 'Employee')}</th><th>{pick(lang, 'Alerte', 'Alert')}</th><th>{pick(lang, 'État', 'State')}</th><th>{pick(lang, 'Essais', 'Tries')}</th><th /></tr></thead>
            <tbody>{list.map((i) => <tr key={i.id}><td className="nowrap">{i.date}</td><td>{names.get(i.employeeId) ?? i.employeeId}</td><td>{kindLabel(lang, i.kind)}</td>
              <td><Badge tone={label[i.state][1]}>{label[i.state][0]}</Badge>{i.reason === 'not_connected' && <div className="muted small">{pick(lang, 'Aucune voie branchée', 'No channel connected')}</div>}</td><td>{i.attempts}</td>
              <td className="right nowrap">{(i.state === 'pending' || i.state === 'failed') && <><RevokeButton url={`/api/staff/outbox?do=retry&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Réessayer', 'Retry')} /> <RevokeButton url={`/api/staff/outbox?do=cancel&id=${encodeURIComponent(i.id)}`} method="POST" label={pick(lang, 'Annuler', 'Cancel')} /></>}</td></tr>)}</tbody></table></div>
        )}
      </Card>
    </>
  );
}
