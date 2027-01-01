import { ServerCheck } from './ServerCheck';
import { CutNotice } from './CutNotice';
import { plain } from '@/lib/domain/format';
import { listOpenShifts } from '@/lib/domain/open-shifts';
import { RemoveButton } from './RemoveButton';
import { pick, type Lang } from '@/lib/core/i18n';
import { ROLE_LABEL, ROLES } from '@/lib/core/roles';
import { actions } from '@/lib/domain';
import { listLocations } from '@/lib/domain/locations';
import { places } from '@/lib/domain/places';
import { listPlanned } from '@/lib/domain/staff';
import { localDate } from '@/lib/core/time';
import { ApiForm } from './ApiForm';
import { PeopleByPlace } from './PlaceForms';
import { Banner, Card, Empty } from './ui';

export async function LocationsScreen({ merchantId, lang, stamp }: { merchantId: string; lang: Lang; stamp: string }) {
  const list = await listLocations(merchantId);
  // What a removal would take with it, said before it happens.
  const { home } = await places(merchantId);
  const coming = await listPlanned(merchantId, localDate(), localDate(Date.now() + 372 * 86400_000));
  const open = await listOpenShifts(merchantId);
  const removal = (id: string, name: string) => {
    const people = Object.values(home).filter((l) => l === id).length;
    const shifts = coming.filter((p) => p.locationId === id).length;
    const offered = open.filter((p) => p.locationId === id).length;
    return `${pick(lang, `Retirer « ${name} » ?`, `Remove “${name}”?`)}${people || shifts || offered ? pick(lang, ` ${plain(lang, people)} personne(s), ${plain(lang, shifts)} quart(s) à venir et ${plain(lang, offered)} quart(s) ouvert(s) n’auront plus cet emplacement.`, ` ${plain(lang, people)} person(s), ${plain(lang, shifts)} coming shift(s) and ${plain(lang, offered)} open shift(s) will no longer have this location.`) : ''}`;
  };
  const t = (fr: string, en: string) => pick(lang, fr, en);
  const options = [{ value: 'general', label: t('Règle générale', 'General rule') }, ...ROLES.map((r) => ({ value: r, label: pick(lang, ROLE_LABEL[r][0], ROLE_LABEL[r][1]) }))];
  return (
    <>
      <Banner tone="warn">{t('Les emplacements servent à classer les employés et les quarts. Les rôles souhaités ci-dessous ne sont pas appliqués : les droits restent ceux de Compte → Actions autorisées.', 'Locations sort people and shifts. The wished roles below are not applied: rights stay those in Account → Authorized actions.')}</Banner>
      <Card title={t('Ajouter un emplacement', 'Add a location')} icon="plus">
        <ServerCheck lang={lang} url="/api/staff/locations" need={['name']} times={[]} longest={40} extra={{ forMerchant: stamp }}><CutNotice lang={lang} rules={{ name: { max: 40, how: 'refused', tidy: true } }}><ApiForm action="/api/staff/locations" extra={{ forMerchant: stamp }} lang={lang} fields={[{ name: 'name', label: t('Nom', 'Name'), required: true }]} submit={t('Ajouter', 'Add')} done={t('Emplacement ajouté.', 'Location added.')} /></CutNotice></ServerCheck>
      </Card>
      <PeopleByPlace merchantId={merchantId} lang={lang} stamp={stamp} />
      {list.length === 0 ? <Card title={t('Emplacements', 'Locations')} icon="store"><Empty icon="store">{t('Aucun emplacement saisi. Ajoutez le premier ci-dessus.', 'No location entered. Add the first one above.')}</Empty></Card> : list.map((l) => (
        <div key={l.id} style={{ overflowWrap: 'anywhere' }}><Card title={l.name} icon="store" right={<span style={{ whiteSpace: 'nowrap' }}><RemoveButton screen={stamp} lang={lang} done="emplacement" url={`/api/staff/locations?id=${l.id}`} label={t('Retirer', 'Remove')} confirm={removal(l.id, l.name)} /></span>} sub={t('Rôle minimal souhaité pour chaque action.', 'Lowest role wished for each action.')}>
          <ApiForm action={`/api/staff/locations?card=${l.id}`} method="PUT" lang={lang} extra={{ id: l.id }}
            fields={actions.filter((a) => a.key !== 'staff.locations').map((a) => ({ name: a.key, label: pick(lang, a.fr, a.en), type: 'select' as const, options, defaultValue: l.min[a.key] ?? 'general' }))}
            submit={t('Enregistrer', 'Save')} done={t('Réglages enregistrés.', 'Settings saved.')} />
        </Card></div>
      ))}
    </>
  );
}
