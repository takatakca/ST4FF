'use client';

// Several tabs of one browser share the session. Coming back to a tab drawn for another business, person or role
// covers it: its content is no longer what this browser may be looking at.
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/core/i18n';

export function StaleTab({ url, screen, lang }: { url: string; screen: string; lang: Lang }) {
  const [stale, setStale] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let off = false;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const res = await fetch(url, { cache: 'no-store', headers: { 'x-screen': screen } }).catch(() => null);
      const j = res?.ok ? await res.json().catch(() => null) : null;
      if (!off && j && j.same === false) setStale(true); // no answer: nothing is known, nothing is hidden
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => { off = true; window.removeEventListener('focus', check); document.removeEventListener('visibilitychange', check); };
  }, [url, screen]);
  useEffect(() => { if (stale) button.current?.focus(); }, [stale]);
  if (!stale) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="stale-tab" className="no-print" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#070f1f', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420, padding: 24 }}>
        <p id="stale-tab">{lang === 'en' ? 'This tab was opened for another business, person or role. Reload it before going on.' : 'Cet onglet a été ouvert pour un autre commerce, une autre personne ou un autre rôle. Rechargez-le avant de continuer.'}</p>
        <button ref={button} type="button" onClick={() => window.location.reload()}>{lang === 'en' ? 'Reload' : 'Recharger'}</button>
      </div>
    </div>
  );
}
