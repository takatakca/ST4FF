// Shift swaps (own shifts, requests received, manager decisions) and week templates.
import { ServerCheck } from './ServerCheck';
import { CutNotice } from './CutNotice';
import { optionNames } from '@/lib/domain/option-name';
import { pauseLabel } from '@/lib/domain/pause-label';
import { tierAtLeast } from '@/lib/app';
import { NO_PLACES, placeName, places } from '@/lib/domain/places';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Retry } from './Retry';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import { localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { say } from '@/lib/domain/errors';
import { dayLabel, goneName, plain } from '@/lib/domain/format';
import { screenStamp } from '@/lib/domain/same-business';
import { employees, listPlanned, weekOf } from '@/lib/domain/staff';
import { published } from '@/lib/domain/publish';
import { busyAt, checkAccept, checkSwapApproval, listSwaps, OPEN, type Swap, type SwapState } from '@/lib/domain/swaps';
import { listTemplates } from '@/lib/domain/templates';

const STATE: Record<SwapState, [string, string, 'ok' | 'warn' | 'stop' | 'plain']> = {
  asked: ['En attente du collègue', 'Waiting for the colleague', 'warn'], accepted: ['Acceptée, à approuver', 'Accepted, to approve', 'warn'],
  approved: ['Approuvée', 'Approved', 'ok'], refused: ['Refusée par le gérant', 'Refused by the manager', 'stop'],
  declined: ['Refusée par le collègue', 'Declined by the colleague', 'stop'], cancelled: ['Annulée', 'Cancelled', 'plain'],
};
const row = { display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0' } as const;

export async function Swaps({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  const manager = ctx.can('staff.schedule');
  const today = localDate();
  const [roster, every, swaps] = await Promise.all([employees(mid), listPlanned(mid, today, weekOf(today, 8).to), listSwaps(mid)]);
  const planned = published(every);
  if (!roster.ok) return <Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} />;
  const names = new Map(roster.list.map((e) => [e.id, e.name]));
  const name = (id: string) => names.get(id) ?? goneName(lang, id);
  // Where the shift is (VIP, like the locations themselves): said in the lists and in the confirmations.
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(mid) : NO_PLACES;
  const at = new Map(planned.map((p) => [p.id, placeName(where, p)]));
  const pauses = new Map(planned.flatMap((p) => (p.pause ? [[p.id, p.pause] as const] : [])));
  const when = (s: { date: string; start: string; end: string; id?: string; shiftId?: string }) => {
    const place = at.get(s.shiftId ?? s.id ?? '');
    const pause = pauses.get(s.shiftId ?? s.id ?? '');
    return `${dayLabel(lang, s.date)}, ${s.start} → ${s.end}${place ? ` · ${place}` : ''}${pause ? ` · ${pauseLabel(lang, pause)}` : ''}`;
  };
  const open = new Set(swaps.filter((s) => OPEN.includes(s.state)).map((s) => s.shiftId));
  const mine = planned.filter((p) => p.employeeId === me && p.date >= today && !open.has(p.id)).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const forMe = swaps.filter((s) => s.to === me && s.state === 'asked' && s.date >= today);
  const asked = swaps.filter((s) => s.from === me && s.date >= today);
  const toDecide = manager ? swaps.filter((s) => s.state === 'accepted' && s.date >= today) : [];
  const button = (s: Swap, url: string, label: string, confirm: string, done: string, check?: { url: string; gone: string }) =>
    <RemoveButton screen={stamp} lang={lang} method="POST" done={done} check={check} url={url} label={label} confirm={confirm} />;
  // Said on the cards, before a button is pressed.
  const cannot = new Map(await Promise.all(toDecide.map(async (s) => { const r = await checkSwapApproval(mid, s.id, roster); return [s.id, r.ok ? '' : r.error] as const; })));
  const wont = new Map(await Promise.all(forMe.map(async (s) => {
    const r = await checkAccept(mid, me, s.id);
    return [s.id, !r.ok ? say(lang, r.error) : (await busyAt(mid, s)) ? pick(lang, 'Vous avez déjà un quart à cette heure : un gérant ne pourra pas approuver.', 'You already have a shift at that time: a manager will not be able to approve.') : ''] as const;
  })));
  const notice = (text: string) => <p className="banner banner-warn" role="status" style={{ width: '100%', margin: 0 }}>{text}</p>;
  const answer = (s: Swap, what: string) => `/api/staff/swaps?do=${what}&id=${encodeURIComponent(s.id)}`;
  return (
    <>
      {manager && (
        <Card title={pick(lang, 'À approuver', 'To approve')} icon="check" right={<Badge>{plain(lang, toDecide.length)}</Badge>} sub={pick(lang, 'L’horaire change seulement quand vous approuvez.', 'The schedule changes only when you approve.')}>
          {toDecide.length === 0 ? <Empty icon="check">{pick(lang, 'Aucun échange à approuver.', 'No swap to approve.')}</Empty> : toDecide.map((s) => (
            <div key={s.id} style={row}>
              <div><strong>{name(s.from)} → {name(s.to)}</strong><div className="muted small">{when(s)}</div></div>
              <div className="row">
                {button(s, `/api/staff/swaps/decide?id=${encodeURIComponent(s.id)}&approve=1`, pick(lang, 'Approuver', 'Approve'), pick(lang, `Donner le quart du ${when(s)} à ${name(s.to)} ?`, `Give the ${when(s)} shift to ${name(s.to)}?`), 'approuve', { url: `/api/staff/swaps/decide?id=${encodeURIComponent(s.id)}`, gone: 'echangePris' })}
                {button(s, `/api/staff/swaps/decide?id=${encodeURIComponent(s.id)}&approve=0`, pick(lang, 'Refuser', 'Refuse'), pick(lang, `Refuser l’échange de ${name(s.from)} avec ${name(s.to)} ?`, `Refuse the swap between ${name(s.from)} and ${name(s.to)}?`), 'refuse')}
              </div>
              {cannot.get(s.id) && notice(`${pick(lang, 'Avant d’approuver : ', 'Before approving: ')}${say(lang, cannot.get(s.id)!)}`)}
            </div>
          ))}
        </Card>
      )}
      <Card title={pick(lang, 'Demandes pour moi', 'Requests for me')} icon="users" right={<Badge>{plain(lang, forMe.length)}</Badge>}>
        {forMe.length === 0 ? <Empty icon="users">{pick(lang, 'Aucune demande.', 'No request.')}</Empty> : forMe.map((s) => (
          <div key={s.id} style={row}>
            <div><strong>{name(s.from)}</strong><div className="muted small">{when(s)}</div></div>
            <div className="row">
              {button(s, answer(s, 'accept'), pick(lang, 'Accepter', 'Accept'), pick(lang, `Prendre le quart du ${when(s)} ? Un gérant devra approuver.`, `Take the ${when(s)} shift? A manager still has to approve.`), 'accepte', { url: `/api/staff/swaps?id=${encodeURIComponent(s.id)}`, gone: 'echangeChange' })}
              {button(s, answer(s, 'decline'), pick(lang, 'Dire non', 'Decline'), pick(lang, 'Refuser cette demande ?', 'Decline this request?'), 'decline')}
            </div>
            {wont.get(s.id) && notice(`${pick(lang, 'Avant d’accepter : ', 'Before accepting: ')}${wont.get(s.id)}`)}
          </div>
        ))}
      </Card>
      <Card title={pick(lang, 'Proposer un de mes quarts', 'Offer one of my shifts')} icon="repeat">
        {/* The form stays on screen after the last shift is offered, so that its confirmation can be read. */}
        {mine.length === 0 && <p className="muted">{pick(lang, 'Aucun quart à venir à proposer.', 'No upcoming shift to offer.')}</p>}
        {(
          <ApiForm action="/api/staff/swaps" lang={lang} extra={{ forMerchant: stamp }} fields={[
            { name: 'shiftId', label: pick(lang, 'Mon quart', 'My shift'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un quart…', 'Choose a shift…') }, ...mine.map((p) => ({ value: p.id, label: when(p) }))] },
            { name: 'to', label: pick(lang, 'Collègue', 'Colleague'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un collègue…', 'Choose a colleague…') }, ...roster.list.filter((e) => e.id !== me).map((e) => ({ value: e.id, label: optionNames(roster.list.map((x) => x.name)).name(e.name) }))] },
          ]} submit={pick(lang, 'Proposer', 'Offer')} done={pick(lang, 'Demande envoyée. Votre collègue la voit dans cet écran.', 'Request sent. Your colleague sees it on this screen.')} />
        )}
      </Card>
      <Card title={pick(lang, 'Mes demandes', 'My requests')} icon="list">
        {asked.length === 0 ? <Empty icon="list">{pick(lang, 'Aucune demande envoyée.', 'No request sent.')}</Empty> : asked.map((s) => (
          <div key={s.id} style={row}>
            <div><strong>{name(s.to)}</strong><div className="muted small">{when(s)}</div><Badge tone={STATE[s.state][2]}>{pick(lang, STATE[s.state][0], STATE[s.state][1])}</Badge></div>
            {OPEN.includes(s.state) && button(s, answer(s, 'cancel'), pick(lang, 'Annuler', 'Cancel'), pick(lang, 'Annuler cette demande ?', 'Cancel this request?'), 'annule')}
          </div>
        ))}
      </Card>
    </>
  );
}

export async function WeekTemplates({ ctx, offset, positions, places, roles }: { ctx: PageCtx; offset: number; positions: Array<{ id: string; name: string }>; roles: Array<[string, string]>; places: Array<{ id: string; name: string }> }) {
  const { lang } = ctx;
  const list = await listTemplates(ctx.merchantId!);
  const stamp = screenStamp(ctx.session);
  return (
    <Card title={pick(lang, 'Modèles de semaine', 'Week templates')} icon="template" sub={pick(lang, 'Gardez une semaine type, puis remplissez la semaine affichée en une fois. Les quarts identiques ne sont pas doublés.', 'Keep a typical week, then fill the week on screen in one step. Identical shifts are not doubled.')}>
      {list.length > 0 && <ApiForm action="/api/staff/templates" lang={lang} extra={{ forMerchant: stamp, week: offset, act: 'apply' }} fields={[
        { name: 'apply', label: pick(lang, 'Modèle', 'Template'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un modèle…', 'Choose a template…') }, ...list.map((t) => ({ value: t.id, label: `${t.name} (${plain(lang, t.shifts.length)})` }))] },
        { name: 'role', label: pick(lang, 'Pour quel rôle', 'For which role'), type: 'select', options: [{ value: '', label: pick(lang, 'Tous les rôles', 'Every role') }, ...roles.map(([value, label]) => ({ value, label }))] },
        ...(positions.length ? [{ name: 'position', label: pick(lang, 'Pour quel poste', 'For which position'), type: 'select' as const, options: [{ value: '', label: pick(lang, 'Tous les postes', 'All positions') }, ...positions.map((x) => ({ value: x.id, label: x.name }))] }] : []),
        ...(places.length ? [{ name: 'location', label: pick(lang, 'Pour quel emplacement', 'For which location'), type: 'select' as const, options: [{ value: '', label: pick(lang, 'Tous les emplacements', 'All locations') }, ...places.map((l) => ({ value: l.id, label: l.name }))] }] : []),
      ]} submit={pick(lang, 'Appliquer à la semaine', 'Apply to the week')} result={pick(lang, '{added} quart(s) ajouté(s), {skipped} ignoré(s), {gone} pour des employés retirés, {onLeave} pendant un congé.', '{added} shift(s) added, {skipped} skipped, {gone} for former employees, {onLeave} during time off.')} />}
      <ServerCheck lang={lang} url="/api/staff/templates" need={['name']} times={[]} longest={40} extra={{ forMerchant: stamp, week: offset }}><CutNotice lang={lang} rules={{ name: { max: 40, how: 'refused', tidy: true } }}><ApiForm action="/api/staff/templates" lang={lang} extra={{ forMerchant: stamp, week: offset }} fields={[{ name: 'name', label: pick(lang, 'Nom du nouveau modèle (semaine affichée)', 'Name of the new template (week on screen)'), required: true }]}
        submit={pick(lang, 'Garder comme modèle', 'Keep as template')} result={pick(lang, 'Modèle « {name} » gardé : {count} quart(s).', 'Template “{name}” kept: {count} shift(s).')} /></CutNotice></ServerCheck>
      {list.map((t) => (
        <div key={t.id} style={row}>
          <div style={{ overflowWrap: 'anywhere' }}>{t.name}<div className="muted small">{pick(lang, `${plain(lang, t.shifts.length)} quart(s)`, `${plain(lang, t.shifts.length)} shift(s)`)}</div></div>
          <RemoveButton screen={stamp} lang={lang} done="modele" url={`/api/staff/templates?id=${encodeURIComponent(t.id)}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, `Retirer le modèle « ${t.name} » ? Les horaires déjà faits restent.`, `Remove the “${t.name}” template? Schedules already made stay.`)} />
        </div>
      ))}
    </Card>
  );
}
