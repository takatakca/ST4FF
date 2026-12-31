import { tierAtLeast } from '@/lib/app';
import { money, pick } from '@/lib/core/i18n';
import type { PageCtx } from '@/lib/core/page';
import { getStore } from '@/lib/core/store';
import { localDate } from '@/lib/core/time';
import { getRules } from '@/lib/domain/rules';
import { say } from '@/lib/domain/errors';
import { appTimeZone } from '@/lib/core/time';
import type { ShiftSales } from '@/lib/domain/shift-sales';
import { payroll, period } from '@/lib/domain/payroll';
import { LocationsScreen } from './LocationsScreen';
import { OutboxScreen } from './OutboxScreen';
import { listMessages } from '@/lib/domain/messages';
import { listLeave, onLeave } from '@/lib/domain/leave';
import { employees, PLANNED, plannedLength, weekOf, weekReport, type Planned } from '@/lib/domain/staff';
import { AlertLog, AlertSettings } from './AlertCenter';
import { ApiForm } from './ApiForm';
import { RevokeButton } from './RevokeButton';
import { Icon } from './icons';
import { Badge, Banner, Bars, Card, Empty, Stat } from './ui';

// ST4FF screens (lib/domain `sections`): the week (hours, cost, labour %), employees, wages, planned schedule.
// The week comes from the address (?week=0 this week, -1 last week…).
const weekParam = (q?: Record<string, string>) => Math.max(-52, Math.min(0, Number(q?.week ?? 0) || 0));

export async function Panel({ ctx, section, query }: { ctx: PageCtx; section: string; query?: Record<string, string> }) {
  switch (section) {
    case '': return <Week ctx={ctx} offset={weekParam(query)} />;
    case 'employees': return <Employees ctx={ctx} />;
    case 'wages': return <Wages ctx={ctx} />;
    case 'schedule': return <Schedule ctx={ctx} offset={weekParam(query)} />;
    case 'messages': return <Messages ctx={ctx} />;
    case 'leave': return <TimeOff ctx={ctx} />;
    case 'alerts': return <Alerts ctx={ctx} />;
    case 'payroll': { const p = period(query?.week, query?.weeks); return <Payroll ctx={ctx} offset={p.offset} weeks={p.weeks} />; }
    case 'outbox': return <Outbox ctx={ctx} />;
    case 'locations': return <LocationsScreen merchantId={ctx.merchantId!} lang={ctx.lang} />;
    default: return null;
  }
}

function WeekNav({ lang, offset, from, to, path }: { lang: 'fr' | 'en'; offset: number; from: string; to: string; path: string }) {
  return (
    <div className="row week-nav">
      <a className="btn ghost" href={`${path}?week=${offset - 1}`} aria-label={pick(lang, 'Semaine précédente', 'Previous week')}><Icon name="chevron" size={16} className="flip" /></a>
      <strong>{from} → {to}</strong>
      {offset < 0 ? <a className="btn ghost" href={`${path}?week=${offset + 1}`} aria-label={pick(lang, 'Semaine suivante', 'Next week')}><Icon name="chevron" size={16} /></a> : <span className="muted small">{pick(lang, 'cette semaine', 'this week')}</span>}
    </div>
  );
}

async function Week({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId, tier } = ctx;
  const w = weekOf(localDate(), offset);
  const r = await weekReport(merchantId!, w.from, w.to);
  if (!r.ok) return <Banner tone="warn">{say(ctx.lang, r.error)}</Banner>;
  const premium = tierAtLeast(tier, 'premium');
  // No wage entered for anyone yet: the cost is unknown, not zero.
  const costKnown = r.rows.some((x) => x.costCents !== null);
  const pct = premium && costKnown && r.salesCents ? Math.round((r.costCents / r.salesCents) * 1000) / 10 : null;
  const showCost = ctx.can('staff.wages');
  // People who worked but have no wage: the cost and the % are then lower than the truth, and the screen says it.
  const missing = r.rows.filter((x) => x.hours > 0 && x.costCents === null).length;
  return (
    <>
      <WeekNav lang={lang} offset={offset} from={w.from} to={w.to} path="/app" />
      {showCost && costKnown && missing > 0 && <Banner tone="warn">{pick(lang, `Coût partiel : ${missing} employé(s) sans taux horaire. Le coût et le % sont plus bas que la réalité.`, `Partial cost: ${missing} employee(s) without a wage. Cost and % are lower than reality.`)} <a href="/app/wages">{pick(lang, 'Entrer les taux', 'Enter the wages')}</a></Banner>}
      <div className="grid">
        <Stat label={pick(lang, 'Heures', 'Hours')} value={r.totalHours.toFixed(1)} note={`${r.rows.length} ${pick(lang, 'employés', 'employees')}`} />
        {showCost && <Stat label={pick(lang, 'Coût de main-d’œuvre', 'Labour cost')} value={costKnown ? money(r.costCents, lang) : '—'} note={costKnown ? (missing ? pick(lang, 'partiel', 'partial') : pick(lang, 'selon les taux entrés', 'from the wages entered')) : <a href="/app/wages">{pick(lang, 'Entrez les taux horaires', 'Enter the hourly wages')}</a>} />}
        {premium && showCost && <Stat label={pick(lang, '% des ventes', '% of sales')} value={pct === null ? '—' : `${missing ? '≥ ' : ''}${pct} %`} tone={pct !== null && pct > 35 ? 'warn' : undefined} note={r.salesCents === null ? '' : `${pick(lang, 'ventes', 'sales')} ${money(r.salesCents, lang)}`} />}
        <Stat label={pick(lang, 'Quarts ouverts', 'Open shifts')} value={r.rows.filter((x) => x.open).length} tone={r.rows.some((x) => x.longOpen) ? 'stop' : undefined} />
      </div>
      <Card title={pick(lang, 'Heures par employé', 'Hours per employee')} icon="chart">
        <Bars rows={r.rows.map((x) => ({ label: x.name, value: x.hours, shown: `${x.hours.toFixed(1)} h`, note: premium && x.plannedHours ? `${pick(lang, 'prévu', 'planned')} ${x.plannedHours.toFixed(1)} h` : undefined }))} empty={pick(lang, 'Aucun quart cette semaine dans Clover.', 'No shift this week in Clover.')} />
      </Card>
      {premium && showCost && r.rows.length > 0 && (
        <Card title={pick(lang, 'Jour par jour', 'Day by day')} icon="calendar" sub={pick(lang, 'Coût au taux de base (les heures supplémentaires se comptent à la semaine). Ventes encaissées avant taxes.', 'Cost at the base wage (overtime is counted per week). Collected sales before tax.')}>
          <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Jour', 'Day')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th><th className="right">{pick(lang, 'Coût', 'Cost')}</th><th className="right">{pick(lang, 'Ventes', 'Sales')}</th><th className="right">%</th></tr></thead>
            <tbody>{r.days.map((d) => {
              const share = d.costCents !== null && d.salesCents ? Math.round((d.costCents / d.salesCents) * 1000) / 10 : null;
              return <tr key={d.date}><td className="nowrap">{new Date(`${d.date}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-CA' : 'fr-CA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</td><td className="right">{d.hours ? d.hours.toFixed(2) : '—'}</td><td className="right">{d.costCents === null ? '—' : money(d.costCents, lang)}{d.missingWages > 0 && d.costCents !== null && <div className="muted small">{pick(lang, 'partiel', 'partial')}</div>}</td><td className="right">{d.salesCents === null ? '—' : money(d.salesCents, lang)}</td><td className="right">{share === null ? '—' : <Badge tone={d.missingWages ? 'plain' : share > 35 ? 'warn' : 'ok'}>{d.missingWages ? '≥ ' : ''}{share} %</Badge>}</td></tr>;
            })}</tbody></table></div>
        </Card>
      )}
      {premium && showCost && <ShiftTable lang={lang} shifts={r.shifts} />}
      {r.rows.length > 0 && (
        <Card title={pick(lang, 'Détail', 'Detail')} icon="list">
          <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Quarts', 'Shifts')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th>{premium && <th className="right">{pick(lang, 'Prévues', 'Planned')}</th>}{showCost && <th className="right">{pick(lang, 'Coût', 'Cost')}</th>}<th /></tr></thead>
            <tbody>{r.rows.map((x) => <tr key={x.employeeId}><td>{x.name}{x.role ? <div className="muted small">{x.role}</div> : null}</td><td className="right">{x.shifts}</td><td className="right">{x.hours.toFixed(2)}</td>{premium && <td className="right">{x.plannedHours ? x.plannedHours.toFixed(2) : '—'}</td>}{showCost && <td className="right">{x.costCents === null ? <a href="/app/wages">{pick(lang, 'taux ?', 'wage?')}</a> : money(x.costCents, lang)}</td>}
              <td>{x.longOpen ? <Badge tone="stop">{pick(lang, 'Quart ouvert > 12 h', 'Shift open > 12 h')}</Badge> : x.open ? <Badge tone="ok">{pick(lang, 'En poste', 'On shift')}</Badge> : null}</td></tr>)}</tbody></table></div>
        </Card>
      )}
    </>
  );
}

async function Messages({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const list = await listMessages(merchantId!);
  const canPost = ctx.can('staff.post_messages');
  return (
    <>
      {canPost && (
        <Card title={pick(lang, 'Écrire à l’équipe', 'Write to the team')} icon="chat" sub={pick(lang, 'Gardé 90 jours. N’y mettez aucun renseignement personnel sensible.', 'Kept 90 days. Do not put sensitive personal information here.')}>
          <ApiForm action="/api/staff/messages" fields={[{ name: 'text', label: pick(lang, 'Message', 'Message'), type: 'textarea', required: true }]} submit={pick(lang, 'Envoyer', 'Send')} done={pick(lang, 'Message publié.', 'Message posted.')} />
        </Card>
      )}
      <p className="muted small">{pick(lang, 'Sur un appareil du commerce : ouvrez ', 'On a store device: open ')}<a href="/team">/team</a>{pick(lang, ' et collez une clé créée dans ', ' and paste a key made in ')}<a href="/app/account/devices">{pick(lang, 'Compte → Appareils', 'Account → Devices')}</a>.</p>
      <Card title={pick(lang, 'Messages', 'Messages')} icon="list" right={<Badge>{list.length}</Badge>}>
        {list.length === 0 ? <Empty icon="chat">{pick(lang, 'Aucun message.', 'No message.')}</Empty> : (
          <div className="table-wrap"><table><tbody>{list.map((m) => <tr key={m.id}><td>{m.text}<div className="muted small">{m.author} · {new Date(m.at).toLocaleString(lang === 'en' ? 'en-CA' : 'fr-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' })}</div></td>{canPost && <td className="right"><RevokeButton url={`/api/staff/messages?id=${m.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, 'Retirer ce message pour toute l’équipe ?', 'Remove this message for the whole team?')} /></td>}</tr>)}</tbody></table></div>
        )}
      </Card>
    </>
  );
}

async function TimeOff({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const [e, all] = await Promise.all([employees(merchantId!), listLeave(merchantId!)]);
  if (!e.ok) return <Banner tone="warn">{say(ctx.lang, e.error)}</Banner>;
  const names = new Map(e.list.map((x) => [x.id, x.name]));
  const today = localDate();
  const list = all.filter((l) => l.to >= today);
  return (
    <>
      <Card title={pick(lang, 'Congés à venir et en cours', 'Current and upcoming time off')} icon="calendar" right={<Badge>{list.length}</Badge>}>
        {list.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun congé noté.', 'No time off noted.')}</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th>{pick(lang, 'Du', 'From')}</th><th>{pick(lang, 'Au', 'To')}</th><th /></tr></thead>
            <tbody>{list.map((l) => <tr key={l.id}><td>{names.get(l.employeeId) ?? l.employeeId}{l.from <= today && <> <Badge tone="warn">{pick(lang, 'En cours', 'Now')}</Badge></>}</td><td className="nowrap">{l.from}</td><td className="nowrap">{l.to}</td><td className="right"><RevokeButton url={`/api/staff/leave?id=${l.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, 'Retirer ce congé ?', 'Remove this time off?')} /></td></tr>)}</tbody></table></div>
        )}
      </Card>
      <Card title={pick(lang, 'Noter un congé', 'Note time off')} icon="plus" sub={pick(lang, 'Aucun motif à inscrire. Pour une seule journée, laissez la fin vide.', 'No reason to enter. For a single day, leave the end empty.')}>
        <ApiForm action="/api/staff/leave" lang={lang} fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: e.list.map((s) => ({ value: s.id, label: s.name })) },
          { name: 'from', label: pick(lang, 'Début', 'Start'), type: 'date', required: true },
          { name: 'to', label: pick(lang, 'Fin', 'End'), type: 'date' },
        ]} submit={pick(lang, 'Enregistrer', 'Save')} done={pick(lang, 'Congé noté.', 'Time off noted.')} />
      </Card>
    </>
  );
}

async function Alerts({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const w = weekOf(localDate(), 0);
  const [r, rules, roster] = await Promise.all([weekReport(merchantId!, w.from, w.to), getRules(merchantId!), employees(merchantId!)]);
  const names = new Map((roster.ok ? roster.list : []).map((x) => [x.id, x.name]));
  if (!r.ok) return <Banner tone="warn">{say(ctx.lang, r.error)}</Banner>;
  const label = { open: pick(lang, 'Quart non fermé', 'Shift left open'), late: pick(lang, 'Retard', 'Late'), break: pick(lang, 'Pause à vérifier', 'Break to check') };
  return (
    <>
      <Card title={pick(lang, 'Cette semaine', 'This week')} icon="megaphone" right={<Badge>{r.alerts.length}</Badge>} sub={pick(lang, `Retard : plus de ${rules.lateGraceMinutes} min. Pause : bloc de plus de ${rules.breakAfterHours} h sans coupure dans Clover.`, `Late: more than ${rules.lateGraceMinutes} min. Break: a block longer than ${rules.breakAfterHours} h with no split in Clover.`)}>
        {r.alerts.length === 0 ? <Empty icon="check">{pick(lang, 'Aucune alerte.', 'No alert.')}</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>{pick(lang, 'Employé', 'Employee')}</th><th>{pick(lang, 'Alerte', 'Alert')}</th><th className="right">{pick(lang, 'Durée', 'Length')}</th></tr></thead>
            <tbody>{r.alerts.map((a, i) => <tr key={i}><td className="nowrap">{a.date}</td><td>{a.name}</td><td><Badge tone={a.kind === 'open' ? 'stop' : 'warn'}>{label[a.kind]}</Badge></td><td className="right">{a.minutes} min</td></tr>)}</tbody></table></div>
        )}
      </Card>
      <AlertLog merchantId={merchantId!} lang={lang} names={names} />
      {ctx.can('staff.wages') && <AlertSettings merchantId={merchantId!} lang={lang} />}
      {ctx.can('staff.wages') && (
        <Card title={pick(lang, 'Règles', 'Rules')} icon="shield" sub={pick(lang, 'Valeurs de départ tirées des normes générales du Québec ; des exceptions existent. À vérifier pour votre commerce.', 'Starting values from Québec general standards; exceptions exist. Check them for your business.')}>
          <ApiForm action="/api/staff/rules" method="PUT" fields={[
            { name: 'weekHours', label: pick(lang, 'Semaine normale (h)', 'Normal week (h)'), type: 'number', defaultValue: String(rules.weekHours) },
            { name: 'multiplier', label: pick(lang, 'Taux des heures sup.', 'Overtime rate'), type: 'number', defaultValue: String(rules.multiplier) },
            { name: 'breakAfterHours', label: pick(lang, 'Pause après (h)', 'Break after (h)'), type: 'number', defaultValue: String(rules.breakAfterHours) },
            { name: 'lateGraceMinutes', label: pick(lang, 'Tolérance de retard (min)', 'Late grace (min)'), type: 'number', defaultValue: String(rules.lateGraceMinutes) },
            { name: 'notify', label: pick(lang, 'Signaler à la Suite TAKATAK (sans noms)', 'Tell the TAKATAK Suite (no names)'), type: 'select', defaultValue: String(rules.notify), options: [{ value: '0', label: pick(lang, 'Non', 'No') }, { value: '1', label: pick(lang, 'Oui', 'Yes') }] },
          ]} submit={pick(lang, 'Enregistrer', 'Save')} done={pick(lang, 'Règles enregistrées.', 'Rules saved.')} />
        </Card>
      )}
    </>
  );
}

async function Outbox({ ctx }: { ctx: PageCtx }) {
  const roster = await employees(ctx.merchantId!);
  return <OutboxScreen merchantId={ctx.merchantId!} lang={ctx.lang} names={new Map((roster.ok ? roster.list : []).map((x) => [x.id, x.name]))} />;
}

async function Payroll({ ctx, offset, weeks }: { ctx: PageCtx; offset: number; weeks: number }) {
  const { lang, merchantId } = ctx;
  const r = await payroll(merchantId!, offset, weeks);
  if (!r.ok) return <Banner tone="warn">{say(lang, r.error)}</Banner>;
  const { from, to, lines } = r.data;
  const file = (format: string) => `/api/staff/export?week=${offset}&weeks=${weeks}&format=${format}`;
  return (
    <>
      <Card title={pick(lang, 'Période', 'Period')} icon="calendar" sub={`${from} → ${to}`}>
        <div className="row">
          {[1, 2, 4].map((n) => <a key={n} className={`btn${n === weeks ? '' : ' ghost'}`} href={`/app/payroll?week=${offset}&weeks=${n}`}>{n} {pick(lang, n > 1 ? 'semaines' : 'semaine', n > 1 ? 'weeks' : 'week')}</a>)}
          <a className="btn ghost" href={`/app/payroll?week=${offset - weeks}&weeks=${weeks}`}>{pick(lang, 'Période précédente', 'Previous period')}</a>
          {offset < 0 && <a className="btn ghost" href={`/app/payroll?week=${Math.min(0, offset + weeks)}&weeks=${weeks}`}>{pick(lang, 'Période suivante', 'Next period')}</a>}
        </div>
      </Card>
      <Card title={pick(lang, 'Aperçu', 'Preview')} icon="money" right={<div className="row"><a className="btn" href={file('csv')}>CSV</a><a className="btn ghost" href={file('json')}>JSON</a></div>} sub={pick(lang, 'Une ligne par employé et par semaine. Montants avant déductions, à vérifier. Rien n’est envoyé automatiquement.', 'One line per employee per week. Gross amounts, to check. Nothing is sent automatically.')}>
        {lines.length === 0 ? <Empty icon="money">{pick(lang, 'Aucune heure sur la période.', 'No hours in the period.')}</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Semaine du', 'Week of')}</th><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Régulières', 'Regular')}</th><th className="right">{pick(lang, 'Supplémentaires', 'Overtime')}</th><th className="right">{pick(lang, 'Brut', 'Gross')}</th></tr></thead>
            <tbody>{lines.map((l) => <tr key={`${l.weekFrom}-${l.employeeId}`}><td className="nowrap">{l.weekFrom}</td><td>{l.name}</td><td className="right">{l.regularHours.toFixed(2)}</td><td className="right">{l.overtimeHours.toFixed(2)}</td><td className="right">{l.grossPayCad === null ? '—' : money(Math.round(l.grossPayCad * 100), lang)}</td></tr>)}</tbody></table></div>
        )}
      </Card>
    </>
  );
}

function ShiftTable({ lang, shifts }: { lang: 'fr' | 'en'; shifts: ShiftSales[] }) {
  const locale = lang === 'en' ? 'en-CA' : 'fr-CA';
  const hour = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <Card title={pick(lang, 'Quart par quart', 'Shift by shift')} icon="clock" sub={pick(lang, 'Ventes de tout le commerce encaissées pendant le quart, avant taxes. Des quarts qui se chevauchent partagent les mêmes ventes : ne les additionnez pas. Coût au taux de base.', 'The whole store’s sales collected during the shift, before tax. Overlapping shifts share the same sales: do not add them up. Cost at the base wage.')}>
      {shifts.length === 0 ? <Empty icon="clock">{pick(lang, 'Aucun quart cette semaine dans Clover.', 'No shift this week in Clover.')}</Empty> : (
        <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Quart', 'Shift')}</th><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th><th className="right">{pick(lang, 'Coût', 'Cost')}</th><th className="right">{pick(lang, 'Ventes pendant', 'Sales during')}</th><th className="right">%</th><th className="right">{pick(lang, 'En même temps', 'Overlapping')}</th></tr></thead>
          <tbody>{shifts.map((s) => {
            const share = s.costCents !== null && s.salesCents ? Math.round((s.costCents / s.salesCents) * 1000) / 10 : null;
            return <tr key={`${s.employeeId}-${s.start}`}><td className="nowrap">{s.date} · {hour(s.start)} → {s.open ? <Badge tone="ok">{pick(lang, 'En cours', 'Now')}</Badge> : hour(s.end)}</td><td>{s.name}</td><td className="right">{s.hours.toFixed(2)}</td><td className="right">{s.costCents === null ? '—' : money(s.costCents, lang)}</td><td className="right">{s.salesCents === null ? '—' : money(s.salesCents, lang)}</td><td className="right">{share === null ? '—' : `${share} %`}</td><td className="right">{s.together ? `+${s.together}` : '—'}</td></tr>;
          })}</tbody></table></div>
      )}
    </Card>
  );
}

async function Employees({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const e = await employees(merchantId!);
  if (!e.ok) return <Banner tone="warn">{say(ctx.lang, e.error)}</Banner>;
  return (
    <Card title={pick(lang, 'Employés dans Clover', 'Employees in Clover')} icon="users" right={<Badge>{e.list.length}</Badge>} sub={pick(lang, 'Pour ajouter ou retirer un employé : Clover → Employés.', 'To add or remove an employee: Clover → Employees.')}>
      {e.list.length === 0 ? <Empty icon="users">{pick(lang, 'Aucun employé dans Clover.', 'No employee in Clover.')}</Empty> : (
        <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Nom', 'Name')}</th><th>{pick(lang, 'Rôle', 'Role')}</th>{ctx.can('staff.wages') && <th className="right">{pick(lang, 'Taux', 'Wage')}</th>}</tr></thead>
          <tbody>{e.list.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.role ?? '—'}</td>{ctx.can('staff.wages') && <td className="right">{x.wageCents === null ? '—' : `${money(x.wageCents, lang)}/h`}</td>}</tr>)}</tbody></table></div>
      )}
    </Card>
  );
}

async function Wages({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const e = await employees(merchantId!);
  if (!e.ok) return <Banner tone="warn">{say(ctx.lang, e.error)}</Banner>;
  const missing = e.list.filter((x) => x.wageCents === null).length;
  return (
    <>
      {missing > 0 && <Banner tone="warn">{pick(lang, `${missing} employé(s) sans taux : leur coût ne compte pas encore.`, `${missing} employee(s) without a wage: their cost does not count yet.`)}</Banner>}
      <Card title={pick(lang, 'Changer un taux', 'Change a wage')} icon="money" sub={pick(lang, 'Gardé dans ST4FF seulement ; vu par les rôles autorisés.', 'Kept in ST4FF only; seen by the allowed roles.')}>
        <ApiForm action="/api/staff/wages" method="PUT" fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: e.list.map((s) => ({ value: s.id, label: `${s.name}${s.wageCents !== null ? ` (${money(s.wageCents, lang)})` : ''}` })) },
          { name: 'wageCents', label: pick(lang, 'Taux ($/h)', 'Wage ($/h)'), type: 'money', required: true },
        ]} submit={pick(lang, 'Enregistrer', 'Save')} done={pick(lang, 'Taux enregistré.', 'Wage saved.')} />
      </Card>
    </>
  );
}

async function Schedule({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId } = ctx;
  const w = weekOf(localDate(), offset);
  const [e, docs, leave] = await Promise.all([employees(merchantId!), getStore().list<Planned>(PLANNED, { merchantId: merchantId!, limit: 2000 }), listLeave(merchantId!)]);
  const names = new Map((e.ok ? e.list : []).map((x) => [x.id, x.name]));
  const week = docs.map((d) => d.data).filter((p) => p.date >= w.from && p.date <= w.to).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  return (
    <>
      <WeekNav lang={lang} offset={offset} from={w.from} to={w.to} path="/app/schedule" />
      <Card title={pick(lang, 'Quarts prévus', 'Planned shifts')} icon="calendar" right={<Badge>{week.reduce((s, p) => s + plannedLength(p), 0).toFixed(1)} h</Badge>}>
        {week.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun quart prévu cette semaine.', 'No shift planned this week.')}</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>{pick(lang, 'Employé', 'Employee')}</th><th>{pick(lang, 'Heures', 'Hours')}</th><th className="right">{pick(lang, 'Durée', 'Length')}</th><th /></tr></thead>
            <tbody>{week.map((p) => <tr key={p.id}><td className="nowrap">{p.date}</td><td>{names.get(p.employeeId) ?? p.employeeId}{onLeave(leave, p.employeeId, p.date) && <> <Badge tone="stop">{pick(lang, 'En congé', 'Time off')}</Badge></>}</td><td>{p.start} → {p.end}</td><td className="right">{plannedLength(p).toFixed(1)} h</td><td className="right"><RevokeButton url={`/api/staff/schedule?id=${p.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, `Retirer le quart du ${p.date}, ${p.start} à ${p.end} ?`, `Remove the ${p.date} shift, ${p.start} to ${p.end}?`)} /></td></tr>)}</tbody></table></div>
        )}
      </Card>
      <Card title={pick(lang, 'Copier la semaine précédente', 'Copy the previous week')} icon="repeat" sub={pick(lang, `Vers la semaine du ${w.from}. Les quarts identiques ne sont pas doublés.`, `Into the week of ${w.from}. Identical shifts are not doubled.`)}>
        <ApiForm action="/api/staff/schedule" fields={[]} extra={{ copyWeek: offset }} submit={pick(lang, 'Copier', 'Copy')} result={pick(lang, '{added} quart(s) copié(s), {skipped} ignoré(s), {onLeave} pendant un congé.', '{added} shift(s) copied, {skipped} skipped, {onLeave} during time off.')} lang={lang} />
      </Card>
      <Card title={pick(lang, 'Planifier un quart', 'Plan a shift')} icon="plus">
        <ApiForm action="/api/staff/schedule" fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: (e.ok ? e.list : []).map((s) => ({ value: s.id, label: s.name })) },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'start', label: pick(lang, 'Début (HH:MM)', 'Start (HH:MM)'), required: true, placeholder: '11:00' },
          { name: 'end', label: pick(lang, 'Fin (HH:MM)', 'End (HH:MM)'), required: true, placeholder: '19:00' },
        ]} submit={pick(lang, 'Ajouter', 'Add')} lang={lang} result={pick(lang, '{onLeave?Quart ajouté. Attention : cet employé est en congé ce jour-là.|Quart ajouté.}', '{onLeave?Shift added. Warning: this employee is off that day.|Shift added.}')} />
      </Card>
    </>
  );
}
