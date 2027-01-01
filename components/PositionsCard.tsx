// The business's positions and who holds each.
import { ServerCheck } from './ServerCheck';
import { CutNotice } from './CutNotice';
import { optionNames } from '@/lib/domain/option-name';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Card } from './ui';
import { pick, type Lang } from '@/lib/core/i18n';
import { goneName, plain } from '@/lib/domain/format';
import { positions } from '@/lib/domain/positions';

export async function PositionsCard({ merchantId, lang, stamp, people }: { merchantId: string; lang: Lang; stamp: string; people: Array<{ id: string; name: string }> }) {
  const p = await positions(merchantId);
  const name = (id: string) => people.find((e) => e.id === id)?.name ?? goneName(lang, id);
  return (
    <Card title={pick(lang, 'Postes', 'Positions')} icon="users" sub={pick(lang, 'Cuisine, service, caisse… Un poste par personne. Il sert aux messages, aux modèles et au rapport ; il ne donne aucun droit.', 'Kitchen, service, cash… One position per person. Used for messages, templates and the report; it grants no right.')}>
      <ServerCheck lang={lang} url="/api/staff/positions" need={['name']} times={[]} longest={30} extra={{ forMerchant: stamp }}><CutNotice lang={lang} rules={{ name: { max: 30, how: 'refused', tidy: true } }}><ApiForm action="/api/staff/positions" lang={lang} extra={{ forMerchant: stamp }} fields={[{ name: 'name', label: pick(lang, 'Nouveau poste', 'New position'), required: true }]} submit={pick(lang, 'Ajouter le poste', 'Add the position')} done={pick(lang, 'Poste ajouté.', 'Position added.')} /></CutNotice></ServerCheck>
      {p.list.length > 0 && <ApiForm action="/api/staff/positions" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') }, ...people.map((e) => ({ value: e.id, label: optionNames(people.map((x) => x.name)).name(e.name) }))] },
        { name: 'positionId', label: pick(lang, 'Poste', 'Position'), type: 'select', options: [{ value: '', label: pick(lang, 'Aucun', 'None') }, ...p.list.map((x) => ({ value: x.id, label: x.name }))] },
      ]} submit={pick(lang, 'Donner le poste', 'Give the position')} done={pick(lang, 'Poste enregistré.', 'Position saved.')} />}
      {p.list.map((x) => { const who = Object.keys(p.of).filter((id) => p.of[id] === x.id); return (
        <div key={x.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', overflowWrap: 'anywhere' }}>
          <div style={{ flex: '1 1 180px' }}><strong>{x.name}</strong> <span className="muted small">({plain(lang, who.length)})</span><div className="muted small">{who.map(name).join(', ') || pick(lang, 'Personne pour l’instant.', 'Nobody yet.')}</div></div>
          <RemoveButton screen={stamp} lang={lang} done="poste" url={`/api/staff/positions?id=${x.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={`${pick(lang, `Retirer le poste « ${x.name} » ?`, `Remove the “${x.name}” position?`)}${who.length ? pick(lang, ` ${plain(lang, who.length)} personne(s) n’auront plus de poste.`, ` ${plain(lang, who.length)} person(s) will no longer have a position.`) : ''}`} />
        </div>
      ); })}
    </Card>
  );
}
