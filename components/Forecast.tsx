// Projected cost of the planned week, for those who may see wages.
import { BoundNotice } from './BoundNotice';
import { Banner, Card, Stat } from './ui';
import { ApiForm } from './ApiForm';
import { labourTarget } from '@/lib/domain/targets';
import { money, pick, type Lang } from '@/lib/core/i18n';
import { num, plain } from '@/lib/domain/format';
import { project, usualSales } from '@/lib/domain/forecast';
import { employees, type Planned } from '@/lib/domain/staff';

export async function Forecast({ merchantId, lang, shifts, place, stamp }: { merchantId: string; lang: Lang; shifts: Planned[]; place?: string; stamp: string }) {
  if (!shifts.length) return null;
  const roster = await employees(merchantId);
  if (!roster.ok) return null;
  const p = project(shifts, new Map(roster.list.map((e) => [e.id, e.wageCents])));
  // Sales are those of the whole business: none is attributed to a location.
  const sales = place ? null : await usualSales(merchantId);
  const share = sales && sales.cents > 0 ? (p.costCents / sales.cents) * 100 : null;
  const target = await labourTarget(merchantId);
  return (
    <Card title={pick(lang, 'Coût projeté de la semaine', 'Projected cost of the week')} icon="money" sub={pick(lang, 'Heures prévues × taux, au taux simple. Sans temps supplémentaire, primes ni pauses déduites : ce n’est pas la paie.', 'Planned hours × wage, at straight time. No overtime, premium or break deduction: this is not payroll.')}>
      {p.missing.length > 0 && <Banner tone="warn">{pick(lang, `Coût partiel : ${plain(lang, p.missing.length)} employé(s) prévu(s) sans taux.`, `Partial cost: ${plain(lang, p.missing.length)} planned employee(s) without a wage.`)} <a href="/app/wages">{pick(lang, 'Entrer les taux', 'Enter the wages')}</a></Banner>}
      {target > 0 && share !== null && <Banner tone={share > target ? 'warn' : 'info'}>{share > target ? pick(lang, `Au-dessus de votre cible de ${num(lang, target)} % : prévu ${num(lang, share)} %.`, `Over your ${num(lang, target)} % target: ${num(lang, share)} % projected.`) : pick(lang, `Sous votre cible de ${num(lang, target)} %.`, `Within your ${num(lang, target)} % target.`)}</Banner>}
      <div className="grid">
        <Stat label={pick(lang, 'Heures prévues', 'Planned hours')} value={`${num(lang, p.hours)} h`} />
        <Stat label={pick(lang, 'Coût projeté', 'Projected cost')} value={money(p.costCents, lang)} />
        <Stat label={pick(lang, 'Ventes habituelles', 'Usual sales')} value={sales === null ? '—' : sales.weeks ? money(sales.cents, lang) : '—'} />
        <Stat label={pick(lang, 'Main-d’œuvre prévue', 'Projected labour')} value={share === null ? '—' : `${num(lang, share)} %`} />
      </div>
      {sales && sales.weeks > 0 && (
        <div className="table-wrap"><table>
          <thead><tr><th>{pick(lang, 'Jour', 'Day')}</th><th className="right">{pick(lang, 'Coût prévu', 'Planned cost')}</th><th className="right">{pick(lang, 'Ventes habituelles ce jour-là', 'Usual sales that day')}</th><th className="right">%</th></tr></thead>
          <tbody>{[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const day = shifts.filter((s) => (new Date(`${s.date}T12:00:00Z`).getUTCDay() + 6) % 7 === i);
            if (!day.length && !sales.byDay[i]) return null;
            const cost = project(day, new Map(roster.list.map((e) => [e.id, e.wageCents]))).costCents;
            return <tr key={i}><td>{(lang === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'])[i]}</td><td className="right">{money(cost, lang)}</td><td className="right">{money(sales.byDay[i], lang)}</td><td className="right">{sales.byDay[i] ? `${num(lang, (cost / sales.byDay[i]) * 100)} %` : '—'}</td></tr>;
          })}</tbody>
        </table></div>
      )}
      <p className="muted small">{place ? pick(lang, `Quarts de « ${place} » seulement. Les ventes Clover sont celles du commerce entier : aucun pourcentage par emplacement.`, `“${place}” shifts only. Clover sales are those of the whole business: no percentage per location.`) : sales === null ? pick(lang, 'Ventes illisibles dans Clover pour le moment : aucun pourcentage.', 'Sales cannot be read from Clover right now: no percentage.')
        : sales.weeks === 0 ? pick(lang, 'Aucune vente sur les 4 dernières semaines : aucun pourcentage.', 'No sales in the last 4 weeks: no percentage.')
          : pick(lang, `Ventes habituelles : moyenne avant taxes de ${sales.weeks} des 4 dernières semaines complètes avec ventes.`, `Usual sales: average before tax of ${sales.weeks} of the last 4 full weeks that had sales.`)}</p>
      <div className="no-print">
        <BoundNotice lang={lang} rules={{ target: { kind: 'number', min: 0, max: 99.9, oneDecimal: true } }}><ApiForm action="/api/staff/forecast/target" lang={lang} extra={{ forMerchant: stamp }} fields={[{ name: 'target', label: pick(lang, 'Cible main-d’œuvre (% des ventes, 0 : aucune)', 'Labour target (% of sales, 0: none)'), required: true, defaultValue: String(target) }]} submit={pick(lang, 'Enregistrer la cible', 'Save the target')} done={pick(lang, 'Cible enregistrée.', 'Target saved.')} /></BoundNotice>
      </div>
    </Card>
  );
}
