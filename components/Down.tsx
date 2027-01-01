'use client';

// Shown instead of the framework's English error page when one of the app's own pages cannot be built (for example
// the database is unreachable). No technical detail; the language follows the visitor's choice or browser.
import { useEffect, useState } from 'react';

type Lang = 'fr' | 'en' | 'es';
const TEXT: Record<Lang, [string, string, string]> = {
  fr: ['Page indisponible pour le moment.', 'Nouvel essai automatique dans 30 secondes.', 'Réessayer'],
  en: ['This page is unavailable right now.', 'It tries again by itself in 30 seconds.', 'Try again'],
  es: ['Página no disponible por el momento.', 'Se vuelve a intentar sola en 30 segundos.', 'Reintentar'],
};

export function Down({ spanish = false }: { spanish?: boolean }) {
  const [lang, setLang] = useState<Lang>('fr');
  useEffect(() => {
    const chosen = /(?:^|;\s*)(?:[a-z0-9]+_)?lang=(fr|en|es)\b/.exec(document.cookie)?.[1] ?? navigator.language.slice(0, 2).toLowerCase();
    setLang(chosen === 'en' || (spanish && chosen === 'es') ? chosen : 'fr');
    const again = setTimeout(() => window.location.reload(), 30_000);
    return () => clearTimeout(again);
  }, [spanish]);
  const [title, wait, button] = TEXT[lang];
  return (
    <main lang={lang} style={{ maxWidth: 520, margin: '0 auto', padding: 24 }}>
      <div role="alert" className="card" style={{ padding: 24 }}>
        <h1 style={{ fontSize: 22 }}>{title}</h1>
        <p className="muted">{wait}</p>
        <button type="button" onClick={() => window.location.reload()}>{button}</button>
      </div>
    </main>
  );
}
