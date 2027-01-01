// Openings: a manager posts and closes them; the team sees the open ones, as they are shown here in the preview.
import { CutNotice } from './CutNotice';
import { plain } from '@/lib/domain/format';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import type { PageCtx } from '@/lib/core/page';
import { HOURS, listJobs, MOMENTS, type Job } from '@/lib/domain/jobs';
import { screenStamp } from '@/lib/domain/same-business';

function Posting({ lang, j }: { lang: Lang; j: Job }) {
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <strong style={{ fontSize: 18 }}>{j.title}</strong>
      <div className="muted small">{pick(lang, HOURS[j.hours][0], HOURS[j.hours][1])} · {pick(lang, MOMENTS[j.moment][0], MOMENTS[j.moment][1])} · {new Date(j.at).toLocaleDateString(lang === 'en' ? 'en-CA' : 'fr-CA', { dateStyle: 'medium' })}</div>
      {j.details && <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{j.details}</p>}
    </div>
  );
}

export async function Jobs({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const all = await listJobs(merchantId!);
  const manager = ctx.can('staff.schedule');
  const open = all.filter((j) => j.open);
  const stamp = screenStamp(ctx.session);
  const row = { display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'start', padding: '12px 0' } as const;
  return (
    <>
      <Card title={manager ? pick(lang, 'Aperçu : ce que l’équipe voit', 'Preview: what the team sees') : pick(lang, 'Postes ouverts', 'Open positions')} icon="megaphone" right={<Badge>{plain(lang, open.length)}</Badge>} sub={pick(lang, 'Intéressé ? Parlez-en à votre gérant : ST4FF ne prend aucune candidature.', 'Interested? Talk to your manager: ST4FF takes no application.')}>
        {open.length === 0 ? <Empty icon="megaphone">{pick(lang, 'Aucun poste ouvert.', 'No open position.')}</Empty> : open.map((j) => <div key={j.id} style={{ padding: '12px 0' }}><Posting lang={lang} j={j} /></div>)}
      </Card>
      {manager && (
        <>
          <Card title={pick(lang, 'Nouvelle annonce', 'New posting')} icon="plus" sub={pick(lang, 'Vue par votre équipe seulement. Rien n’est publié ailleurs ni envoyé. N’y mettez aucun renseignement sur une personne.', 'Seen by your team only. Nothing is published elsewhere or sent. Put no information about a person in it.')}>
            <CutNotice lang={lang} rules={{ title: { max: 60, how: 'refused', tidy: true }, details: { max: 500, how: 'refused' } }}><ApiForm action="/api/staff/jobs" lang={lang} extra={{ forMerchant: stamp, once: crypto.randomUUID() }} fields={[
              { name: 'title', label: pick(lang, 'Poste', 'Position'), required: true },
              { name: 'hours', label: pick(lang, 'Horaire', 'Hours'), type: 'select', options: Object.entries(HOURS).map(([k, v]) => ({ value: k, label: pick(lang, v[0], v[1]) })) },
              { name: 'moment', label: pick(lang, 'Moment', 'When'), type: 'select', options: Object.entries(MOMENTS).map(([k, v]) => ({ value: k, label: pick(lang, v[0], v[1]) })) },
              { name: 'details', label: pick(lang, 'Détails', 'Details'), type: 'textarea' },
            ]} submit={pick(lang, 'Publier à l’équipe', 'Post to the team')} done={pick(lang, 'Annonce publiée à l’équipe.', 'Posting shown to the team.')} /></CutNotice>
          </Card>
          <Card title={pick(lang, 'Mes annonces', 'My postings')} icon="list" right={<Badge>{plain(lang, all.length)}</Badge>}>
            {all.length === 0 && <Empty icon="list">{pick(lang, 'Aucune annonce.', 'No posting.')}</Empty>}
            {all.map((j) => (
              <div key={j.id} style={row}>
                <div style={{ flex: '1 1 200px' }}><Posting lang={lang} j={j} /><Badge tone={j.open ? 'ok' : 'plain'}>{j.open ? pick(lang, 'Ouverte', 'Open') : pick(lang, 'Fermée', 'Closed')}</Badge></div>
                <div className="row">
                  <RemoveButton screen={stamp} lang={lang} method="POST" done="annonce" url={`/api/staff/jobs?id=${j.id}&open=${j.open ? '0' : '1'}`} label={j.open ? pick(lang, 'Fermer', 'Close') : pick(lang, 'Rouvrir', 'Reopen')} />
                  <RemoveButton screen={stamp} lang={lang} done="annonceRetiree" url={`/api/staff/jobs?id=${j.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, `Retirer l’annonce « ${j.title} » ?`, `Remove the “${j.title}” posting?`)} />
                </div>
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
