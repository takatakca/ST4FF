// How the team sees the schedule, and the button that shows a week's drafts.
import { ApiForm } from './ApiForm';
import { Card } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import { dayLabel } from '@/lib/domain/format';

export function PublishCard({ lang, stamp, manual, week, drafts }: { lang: Lang; stamp: string; manual: boolean; week: string; drafts: number }) {
  return (
    <Card title={pick(lang, 'Publication de l’horaire', 'Schedule publication')} icon="megaphone" right={manual ? <Badge tone={drafts ? 'warn' : 'ok'}>{drafts ? pick(lang, `${drafts} brouillon(s)`, `${drafts} draft(s)`) : pick(lang, 'Tout est publié', 'All published')}</Badge> : undefined}
      sub={manual ? pick(lang, 'Les quarts ajoutés ou déplacés restent en brouillon, vus par les gérants seulement, jusqu’à la publication : un quart déplacé disparaît pour l’équipe d’ici là. Les brouillons ne comptent ni comme absence ni comme retard. Rien n’est envoyé.', 'Added or moved shifts stay drafts, seen by managers only, until published: a moved shift disappears for the team until then. Drafts count neither as absence nor as lateness. Nothing is sent.') : pick(lang, 'Chaque quart est visible par l’équipe dès son enregistrement.', 'Each shift is seen by the team as soon as it is saved.')}>
      {/* Kept while the mode is manual, so that the confirmation stays once the last draft is published. */}
      {manual && <ApiForm action="/api/staff/schedule/publish" lang={lang} fields={[]} extra={{ forMerchant: stamp, week }} submit={pick(lang, `Publier la semaine du ${dayLabel(lang, week)}`, `Publish the week of ${dayLabel(lang, week)}`)} result={pick(lang, '{count} quart(s) publié(s).', '{count} shift(s) published.')} />}
      <ApiForm action="/api/staff/schedule/publish" lang={lang} fields={[{ name: 'mode', label: pick(lang, 'Mode', 'Mode'), type: 'select', defaultValue: manual ? 'manual' : 'instant', options: [{ value: 'instant', label: pick(lang, 'Visible tout de suite', 'Seen right away') }, { value: 'manual', label: pick(lang, 'Brouillon jusqu’à la publication', 'Draft until published') }] }]} extra={{ forMerchant: stamp }} submit={pick(lang, 'Enregistrer le mode', 'Save the mode')} done={pick(lang, 'Mode enregistré.', 'Mode saved.')} />
    </Card>
  );
}
