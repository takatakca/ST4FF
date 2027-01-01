// Who is where, and the location of a given shift.
import { optionNames } from '@/lib/domain/option-name';
import { ApiForm } from './ApiForm';
import { Card, Empty } from './ui';
import { pick, type Lang } from '@/lib/core/i18n';
import { goneName, plain } from '@/lib/domain/format';
import { places } from '@/lib/domain/places';
import { employees } from '@/lib/domain/staff';

const none = (lang: Lang, text: [string, string], list: Array<{ id: string; name: string }>) => [{ value: '', label: pick(lang, text[0], text[1]) }, ...list.map((l) => ({ value: l.id, label: l.name }))];

export async function PeopleByPlace({ merchantId, lang, stamp }: { merchantId: string; lang: Lang; stamp: string }) {
  const [p, roster] = await Promise.all([places(merchantId), employees(merchantId)]);
  if (!p.list.length || !roster.ok) return null;
  const name = (id: string) => roster.list.find((e) => e.id === id)?.name ?? goneName(lang, id);
  return (
    <Card title={pick(lang, 'Employés par emplacement', 'People by location')} icon="users" sub={pick(lang, 'Un emplacement par personne ; un quart peut en nommer un autre. Aucun droit n’en dépend.', 'One location per person; a shift may name another. No right depends on it.')}>
      <ApiForm action="/api/staff/locations/assign" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') }, ...roster.list.map((e) => ({ value: e.id, label: optionNames(roster.list.map((x) => x.name)).name(e.name) }))] },
        { name: 'locationId', label: pick(lang, 'Emplacement', 'Location'), type: 'select', options: none(lang, ['Aucun', 'None'], p.list) },
      ]} submit={pick(lang, 'Assigner', 'Assign')} done={pick(lang, 'Assignation enregistrée.', 'Assignment saved.')} />
      {p.list.map((l) => { const who = Object.keys(p.home).filter((id) => p.home[id] === l.id); return (
        <div key={l.id} style={{ padding: '8px 0', overflowWrap: 'anywhere' }}><strong>{l.name}</strong> <span className="muted small">({plain(lang, who.length)})</span><div className="muted small">{who.map(name).join(', ') || pick(lang, 'Personne pour l’instant.', 'Nobody yet.')}</div></div>
      ); })}
    </Card>
  );
}

export function ShiftPlace({ lang, stamp, list, shifts }: { lang: Lang; stamp: string; list: Array<{ id: string; name: string }>; shifts: Array<{ id: string; label: string }> }) {
  if (!list.length) return null;
  return (
    <Card title={pick(lang, 'Emplacement d’un quart', 'Location of a shift')} icon="store" sub={pick(lang, 'Pour un quart ailleurs que l’emplacement habituel de la personne.', 'For a shift somewhere else than the person’s usual location.')}>
      {shifts.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun quart cette semaine.', 'No shift this week.')}</Empty> : <ApiForm action="/api/staff/locations/shift" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'shiftId', label: pick(lang, 'Quart', 'Shift'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un quart…', 'Choose a shift…') }, ...shifts.map((s) => ({ value: s.id, label: s.label }))] },
        { name: 'locationId', label: pick(lang, 'Emplacement', 'Location'), type: 'select', options: none(lang, ['Celui de la personne', 'The person’s own'], list) },
      ]} submit={pick(lang, 'Enregistrer l’emplacement', 'Save the location')} done={pick(lang, 'Emplacement du quart enregistré.', 'Shift location saved.')} />}
    </Card>
  );
}
