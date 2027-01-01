// Shown at once while a screen is still reading. No script: the « slow » line appears by itself (CSS), because a
// pending section is not yet interactive in the browser.
import { pick, type Lang } from '@/lib/core/i18n';

const CSS = '@keyframes late{to{visibility:visible}} .late{visibility:hidden;animation:late 0s 8s forwards}';

export function Loading({ lang, what }: { lang: Lang; what: string }) {
  return (
    <div className="card" role="status" aria-busy="true" style={{ padding: 20 }}>
      <style>{CSS}</style>
      <p style={{ margin: 0 }}>{what}</p>
      <p className="late muted small">{pick(lang, 'Clover est lent. La page continue d’essayer ; ', 'Clover is slow. The page keeps trying; ')}<a href="">{pick(lang, 'recommencer', 'start over')}</a></p>
    </div>
  );
}
