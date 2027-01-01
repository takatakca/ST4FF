'use client';

// The app's own remove / cancel button: asks first, then says what was done. The message lives in the address
// (?fait=…) so it survives the row disappearing, and the keyboard lands on it.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/core/i18n';

// Where the person was when they acted: the row may move once read again, and the browser would follow it.
let leftAt: number | null = null;

export function RemoveButton({ check, url, label, confirm, done, who, screen, lang, method = 'DELETE' }: {
  /** Asked first, writes nothing. A 409 means the screen is out of date: it is read again and `gone` says why.
   *  A `warn` does not block: it opens the question. */
  check?: { url: string; gone: string };
  url: string; label: string; confirm?: string; done: string; lang: Lang; method?: 'DELETE' | 'POST';
  /** An id (never a name) the page uses to say whom it was about. */
  who?: string;
  /** What the screen was drawn for (see same-business). */
  screen: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function read(said: string) {
    const here = new URL(window.location.href);
    here.searchParams.set('fait', said);
    if (who) here.searchParams.set('qui', who); else here.searchParams.delete('qui');
    here.searchParams.set('t', String(Date.now()));
    leftAt = window.scrollY;
    router.replace(here.pathname + here.search, { scroll: false });
    router.refresh();
  }
  async function go() {
    let warn = '';
    if (check) {
      setBusy(true); setError('');
      const asked = await fetch(check.url, { headers: { 'x-screen': screen }, cache: 'no-store' }).catch(() => null);
      setBusy(false);
      // No answer: let the action itself say what is wrong.
      if (asked && !asked.ok) {
        if (asked.status === 409) return read(check.gone);
        return setError(((await asked.json().catch(() => ({}))) as { error?: string }).error ?? '');
      }
      if (asked) warn = ((await asked.json().catch(() => ({}))) as { warn?: string }).warn ?? '';
    }
    if (confirm && !window.confirm(warn ? `${warn}\n\n${confirm}` : confirm)) {
      // Said no after a warning: the screen is read again so that the card carries it too.
      if (warn) router.refresh();
      return;
    }
    setBusy(true); setError('');
    const res = await fetch(url, { method, headers: { 'x-screen': screen } }).catch(() => null);
    setBusy(false);
    if (!res) return setError(lang === 'en' ? 'Network unavailable. Nothing was changed.' : 'Réseau indisponible. Rien n’a été changé.');
    if (!res.ok) {
      const said = ((await res.json().catch(() => ({}))) as { error?: string }).error;
      return setError(said ?? (lang === 'en' ? 'This could not be done. Try again.' : 'L’action n’a pas pu être faite. Réessayez.'));
    }
    read(done);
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
    // Focused without scrolling: on a long list the person stays where they acted.
    ref.current?.focus({ preventScroll: true });
    if (leftAt !== null) window.scrollTo({ top: leftAt, behavior: 'instant' });
    leftAt = null;
    // Said once: a reload, the back button or another business must not show it again.
    const here = new URL(window.location.href);
    for (const name of ['fait', 'qui', 't']) here.searchParams.delete(name);
    window.history.replaceState(window.history.state, '', here.pathname + here.search);
  }, [stamp]);
  // Pinned under the top bar, so it is read from anywhere in the list.
  return <p ref={ref} tabIndex={-1} className="banner banner-info no-print" role="status" style={{ position: 'sticky', top: 76, zIndex: 15, background: 'var(--navy)' }}>{text}</p>;
}
