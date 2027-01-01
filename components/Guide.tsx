// The app's own guidance: « first steps » while a new store has nothing yet, and a short help folded under each screen.
import { plain } from '@/lib/domain/format';
import { pick, type Lang } from '@/lib/core/i18n';
import { Card } from './ui';
import { Badge } from './Badge';

export interface Step { done: boolean; text: string; href?: string; go?: string; optional?: boolean }

/** Shown until every needed step is done (optional ones do not keep it on the screen). */
export function FirstSteps({ lang, steps }: { lang: Lang; steps: Step[] }) {
  if (steps.every((s) => s.done || s.optional)) return null;
  return (
    <div className="no-print">
      <Card title={pick(lang, 'Premiers pas', 'First steps')} icon="check" right={<Badge>{plain(lang, steps.filter((s) => s.done).length)} / {plain(lang, steps.length)}</Badge>}>
        <ol style={{ margin: 0, paddingLeft: 20 }}>{steps.map((s) => (
          <li key={s.text} style={{ padding: '6px 0' }}>
            <span className={s.done ? 'muted' : undefined}>{s.done ? '✓ ' : ''}{s.text}{s.optional ? pick(lang, ' (facultatif)', ' (optional)') : ''}</span>
            {!s.done && s.href && <> · <a href={s.href}>{s.go}</a></>}
          </li>
        ))}</ol>
      </Card>
    </div>
  );
}

export function ScreenHelp({ lang, lines }: { lang: Lang; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <details className="no-print muted" style={{ marginTop: 16 }}>
      <summary style={{ cursor: 'pointer' }}>{pick(lang, 'Aide de cet écran', 'Help for this screen')}</summary>
      <ul>{lines.map((l) => <li key={l} style={{ padding: '3px 0' }}>{l}</li>)}</ul>
    </details>
  );
}
