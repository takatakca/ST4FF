'use client';

// The app's own remove / cancel button: asks first, then says what was done. The message lives in the address
// (?fait=…) so it survives the row disappearing, and the keyboard lands on it.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/core/i18n';

export function RemoveButton({ url, label, confirm, done, who, screen, lang, method = 'DELETE' }: {
  url: string; label: string; confirm?: string; done: string; lang: Lang; method?: 'DELETE' | 'POST';
  /** An id (never a name) the page uses to say whom it was about. */
  who?: string;
  /** What the screen was drawn for (see same-business). */
  screen: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true); setError('');
    const res = await fetch(url, { method, headers: { 'x-screen': screen } }).catch(() => null);
    setBusy(false);
    if (!res) return setError(lang === 'en' ? 'Network unavailable. Nothing was changed.' : 'Réseau indisponible. Rien n’a été changé.');
    if (!res.ok) {
      const said = ((await res.json().catch(() => ({}))) as { error?: string }).error;
      // The shared role check answers in English only.
      if (lang !== 'en' && said?.startsWith('Your role')) return setError('Votre rôle ne permet pas cette action. Le propriétaire peut le changer dans Compte → Actions autorisées.');
      return setError(said ?? (lang === 'en' ? 'This could not be done. Try again.' : 'L’action n’a pas pu être faite. Réessayez.'));
    }
    const here = new URL(window.location.href);
    here.searchParams.set('fait', done);
    if (who) here.searchParams.set('qui', who); else here.searchParams.delete('qui');
    here.searchParams.set('t', String(Date.now()));
    router.replace(here.pathname + here.search, { scroll: false });
    router.refresh();
  }
  return (
    <>
      <button type="button" className="ghost" disabled={busy} onClick={go}>{busy ? '…' : label}</button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </>
  );
}

export function Done({ text, stamp }: { text: string; stamp: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.focus();
    // Said once: a reload, the back button or another business must not show it again.
    const here = new URL(window.location.href);
    for (const name of ['fait', 'qui', 't']) here.searchParams.delete(name);
    window.history.replaceState(window.history.state, '', here.pathname + here.search);
  }, [stamp]);
  return <p ref={ref} tabIndex={-1} className="banner banner-info no-print" role="status">{text}</p>;
}
