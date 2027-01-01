// Own availability and time off requests, the manager's decisions, and open shifts.
import { RosterDown } from './RosterDown';
import { BoundNotice } from './BoundNotice';
import { pauseLabel } from '@/lib/domain/pause-label';
import { tierAtLeast } from '@/lib/app';
import { NO_PLACES, chosen, places } from '@/lib/domain/places';
import { ApiForm } from './ApiForm';
import { AvailabilityForm } from './AvailabilityForm';
import { RemoveButton } from './RemoveButton';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import { localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { listAvailability, type Day } from '@/lib/domain/availability';
import { dayLabel, missingName, plain } from '@/lib/domain/format';
import { checkApproval, listOpenShifts } from '@/lib/domain/open-shifts';
import { say } from '@/lib/domain/errors';
import { screenStamp } from '@/lib/domain/same-business';
import { employees } from '@/lib/domain/staff';
import { checkLeaveApproval, listRequests, type RequestState } from '@/lib/domain/time-off';

const STATE: Record<RequestState, [string, string, 'ok' | 'warn' | 'stop' | 'plain']> = {
  asked: ['En attente', 'Waiting', 'warn'], approved: ['Approuvé', 'Approved', 'ok'], refused: ['Refusé', 'Refused', 'stop'], cancelled: ['Annulé', 'Cancelled', 'plain'],
};
const row = { display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0' } as const;
const range = (lang: Lang, r: { from: string; to: string }) => (r.from === r.to ? dayLabel(lang, r.from) : `${dayLabel(lang, r.from)} → ${dayLabel(lang, r.to)}`);
const SHORT = { fr: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };

/** « Mar : non · Jeu : 16:00 → » : only the days with a limit. */
export function limits(lang: Lang, days: Day[]): string {
  const names = SHORT[lang === 'en' ? 'en' : 'fr'];
  const parts = days.map((d, i) => (!d.on ? `${names[i]} ${pick(lang, 'non', 'no')}` : d.from || d.to ? `${names[i]} ${d.from || '…'} → ${d.to || '…'}` : '')).filter(Boolean);
  return parts.join(' · ') || pick(lang, 'Toujours disponible', 'Always available');
}

export async function Requests({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  const manager = ctx.can('staff.schedule');
  const today = localDate();
  const [requests, availability, roster] = await Promise.all([listRequests(mid), listAvailability(mid), manager ? employees(mid) : null]);
  const names = new Map((roster?.ok ? roster.list : []).map((e) => [e.id, e.name]));
  const name = (id: string) => names.get(id) ?? missingName(lang, id, !roster || roster.ok);
  const mine = requests.filter((r) => r.employeeId === me && r.to >= today);
  const waiting = manager ? requests.filter((r) => r.state === 'asked' && r.to >= today) : [];
  // Said on the card, before « Approuver » is pressed.
  const refused = new Map(await Promise.all((roster?.ok ? waiting : []).map(async (r) => { const a = await checkLeaveApproval(mid, r.id, roster!); return [r.id, a.ok ? '' : a.error] as const; })));
  return (
    <>
      {roster && !roster.ok && <RosterDown lang={lang} error={roster.error} />}
      {manager && (
        <Card title={pick(lang, 'Congés à approuver', 'Time off to approve')} icon="check" right={<Badge>{plain(lang, waiting.length)}</Badge>}>
          {waiting.length === 0 ? <Empty icon="check">{pick(lang, 'Aucune demande.', 'No request.')}</Empty> : waiting.map((r) => (
            <div key={r.id} style={row}>
              <div><strong>{name(r.employeeId)}</strong><div className="muted small">{range(lang, r)}</div></div>
              <div className="row">
                <RemoveButton screen={stamp} lang={lang} method="POST" done="congeOk" check={{ url: `/api/staff/requests/decide?id=${r.id}`, gone: 'congePris' }} url={`/api/staff/requests/decide?id=${r.id}&approve=1`} label={pick(lang, 'Approuver', 'Approve')} confirm={pick(lang, `Approuver le congé de ${name(r.employeeId)}, ${range(lang, r)} ?`, `Approve ${name(r.employeeId)}’s time off, ${range(lang, r)}?`)} />
                <RemoveButton screen={stamp} lang={lang} method="POST" done="congeNon" url={`/api/staff/requests/decide?id=${r.id}&approve=0`} label={pick(lang, 'Refuser', 'Refuse')} confirm={pick(lang, `Refuser le congé de ${name(r.employeeId)} ?`, `Refuse ${name(r.employeeId)}’s time off?`)} />
              </div>
              {refused.get(r.id) && <p className="banner banner-warn" role="status" style={{ width: '100%', margin: 0 }}>{pick(lang, 'Avant d’approuver : ', 'Before approving: ')}{say(lang, refused.get(r.id)!)}</p>}
            </div>
          ))}
        </Card>
      )}
      {manager && (
        <Card title={pick(lang, 'Disponibilités de l’équipe', 'Team availability')} icon="users">
          {[...availability].length === 0 ? <Empty icon="users">{pick(lang, 'Personne n’a encore indiqué ses disponibilités.', 'Nobody has given their availability yet.')}</Empty> : [...availability].filter(([id]) => names.has(id)).map(([id, days]) => (
            <div key={id} style={{ padding: '8px 0' }}><strong>{name(id)}</strong><div className="muted small">{limits(lang, days)}</div></div>
          ))}
        </Card>
      )}
      <Card title={pick(lang, 'Demander un congé', 'Ask for time off')} icon="calendar" sub={pick(lang, 'Les dates seulement, sans motif. Un gérant répond ici.', 'Dates only, no reason. A manager answers here.')}>
        <BoundNotice lang={lang} rules={{ to: { kind: 'notBefore', other: 'from', maxDays: 120 } }}><ApiForm action="/api/staff/requests" lang={lang} extra={{ forMerchant: stamp }} fields={[
          { name: 'from', label: pick(lang, 'Début', 'Start'), type: 'date', required: true },
          { name: 'to', label: pick(lang, 'Fin (si plus d’un jour)', 'End (if more than one day)'), type: 'date' },
        ]} submit={pick(lang, 'Demander', 'Ask')} done={pick(lang, 'Demande envoyée.', 'Request sent.')} /></BoundNotice>
        {mine.map((r) => (
          <div key={r.id} style={row}>
            <div>{range(lang, r)}<div><Badge tone={STATE[r.state][2]}>{pick(lang, STATE[r.state][0], STATE[r.state][1])}</Badge></div></div>
            {r.state === 'asked' && <RemoveButton screen={stamp} lang={lang} method="POST" done="annule" url={`/api/staff/requests?cancel=${r.id}`} label={pick(lang, 'Annuler', 'Cancel')} confirm={pick(lang, 'Annuler cette demande ?', 'Cancel this request?')} />}
          </div>
        ))}
      </Card>
      <Card title={pick(lang, 'Mes disponibilités', 'My availability')} icon="clock" sub={pick(lang, 'Votre semaine habituelle. La personne qui fait l’horaire le voit ; rien n’est bloqué.', 'Your usual week. Whoever builds the schedule sees it; nothing is blocked.')}>
        <AvailabilityForm lang={lang} screen={stamp} saved={availability.get(me) ?? null} />
      </Card>
    </>
  );
}

export async function OpenShifts({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  const manager = ctx.can('staff.schedule');
  const [list, roster] = await Promise.all([listOpenShifts(mid), manager ? employees(mid) : null]);
  const names = new Map((roster?.ok ? roster.list : []).map((e) => [e.id, e.name]));
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(mid) : NO_PLACES;
  // Said on the card, before « Approuver » is pressed: why the shift could not be given to who asked.
  const refused = new Map(roster?.ok ? await Promise.all(list.filter((s) => s.claimedBy).map(async (s) => { const r = await checkApproval(mid, s.id, roster); return [s.id, r.ok ? '' : r.error] as const; })) : []);
  return (
    <Card title={pick(lang, 'Quarts ouverts', 'Open shifts')} icon="plus" right={<Badge>{plain(lang, list.length)}</Badge>} sub={pick(lang, 'Offerts à l’équipe : une personne le demande, un gérant approuve.', 'Offered to the team: one person asks, a manager approves.')}>
      {list.length === 0 && <Empty icon="calendar">{pick(lang, 'Aucun quart ouvert.', 'No open shift.')}</Empty>}
      {list.map((s) => {
        const place = chosen(where, s.locationId ?? '')?.name;
        const when = `${dayLabel(lang, s.date)}, ${s.start} → ${s.end}${place ? ` · ${place}` : ''}${s.pause ? ` · ${pauseLabel(lang, s.pause)}` : ''}`;
        const by = s.claimedBy ? names.get(s.claimedBy) ?? missingName(lang, s.claimedBy, !roster || roster.ok) : null;
        const url = `/api/staff/open-shifts?id=${s.id}`;
        return (
          <div key={s.id} style={row}>
            <div><strong>{when}</strong><div className="muted small">{!s.claimedBy ? pick(lang, 'Libre', 'Free') : s.claimedBy === me ? pick(lang, 'Demandé par vous, à approuver', 'Asked by you, to approve') : manager ? pick(lang, `Demandé par ${by}`, `Asked by ${by}`) : pick(lang, 'Déjà demandé', 'Already asked')}</div></div>
            <div className="row">
              {!s.claimedBy && <RemoveButton screen={stamp} lang={lang} method="POST" done="pris" check={{ url: `/api/staff/open-shifts/claim?id=${s.id}`, gone: 'dejaPris' }} url={`/api/staff/open-shifts/claim?id=${s.id}&take=1`} label={pick(lang, 'Je le prends', 'I’ll take it')} confirm={pick(lang, `Demander le quart du ${when} ?`, `Ask for the ${when} shift?`)} />}
              {s.claimedBy === me && <RemoveButton screen={stamp} lang={lang} method="POST" done="annule" url={`/api/staff/open-shifts/claim?id=${s.id}&take=0`} label={pick(lang, 'Me retirer', 'Withdraw')} confirm={pick(lang, 'Retirer votre demande ?', 'Withdraw your request?')} />}
              {manager && s.claimedBy && <RemoveButton screen={stamp} lang={lang} method="POST" done="donne" check={{ url, gone: 'prisAlors' }} url={`${url}&approve=1`} label={pick(lang, 'Approuver', 'Approve')} confirm={pick(lang, `Donner le quart du ${when} à ${by} ?`, `Give the ${when} shift to ${by}?`)} />}
              {manager && s.claimedBy && <RemoveButton screen={stamp} lang={lang} method="POST" done="libre" url={`${url}&approve=0`} label={pick(lang, 'Refuser', 'Refuse')} confirm={pick(lang, `Refuser la demande de ${by} ? Le quart redevient libre.`, `Refuse ${by}’s request? The shift is free again.`)} />}
              {manager && <RemoveButton screen={stamp} lang={lang} done="quart" url={url} label={pick(lang, 'Retirer', 'Remove')} confirm={`${pick(lang, `Retirer le quart ouvert du ${when} ?`, `Remove the ${when} open shift?`)}${by ? pick(lang, ` La demande faite par ${by} sera aussi retirée.`, ` ${by}’s request will be removed too.`) : ''}`} />}
            </div>
            {refused.get(s.id) && <p className="banner banner-warn" role="status" style={{ width: '100%', margin: 0 }}>{pick(lang, 'Avant d’approuver : ', 'Before approving: ')}{say(lang, refused.get(s.id)!)}</p>}
          </div>
        );
      })}
      {manager && <BoundNotice lang={lang} rules={{ date: { kind: 'since', days: 31 }, start: { kind: 'time' }, end: { kind: 'shiftEnd', start: 'start', maxHours: 16 }, pauseFrom: [{ kind: 'time' }, { kind: 'with', other: 'pauseMinutes' }], pauseMinutes: [{ kind: 'number', min: 5, max: 180, int: true }, { kind: 'with', other: 'pauseFrom' }, { kind: 'inside', start: 'start', end: 'end', from: 'pauseFrom' }] }}><ApiForm action="/api/staff/open-shifts" lang={lang} extra={{ forMerchant: stamp, once: crypto.randomUUID() }} fields={[
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'start', label: pick(lang, 'Début (HH:MM)', 'Start (HH:MM)'), required: true, placeholder: '11:00' },
        { name: 'end', label: pick(lang, 'Fin (HH:MM)', 'End (HH:MM)'), required: true, placeholder: '19:00' },
        { name: 'pauseFrom', label: pick(lang, 'Pause prévue à (HH:MM, facultatif)', 'Planned break at (HH:MM, optional)'), placeholder: '15:00' },
        { name: 'pauseMinutes', label: pick(lang, 'Durée de la pause (minutes)', 'Break length (minutes)'), placeholder: '30' },
        ...(where.list.length ? [{ name: 'locationId', label: pick(lang, 'Emplacement', 'Location'), type: 'select' as const, options: [{ value: '', label: pick(lang, 'Celui de la personne', 'The person’s own') }, ...where.list.map((l) => ({ value: l.id, label: l.name }))] }] : []),
      ]} submit={pick(lang, 'Offrir ce quart', 'Offer this shift')} done={pick(lang, 'Quart offert à l’équipe.', 'Shift offered to the team.')} /></BoundNotice>}
    </Card>
  );
}
