'use client';

// « Réessayer » on a screen that could not read something: the page is asked again from the server, once at a time.
// After Clover refused for too many requests, the button waits: tapping again would only be refused again.
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import type { Lang } from '@/lib/core/i18n';

export function Retry({ text, at, lang, wait = 0 }: { text: string; at: string; lang: Lang; wait?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [left, setLeft] = useState(wait);
  useEffect(() => {
    setLeft(wait);
    if (!wait) return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [at, wait]);
  return (
    <div className="banner banner-warn" role="alert">
      <p style={{ margin: 0 }}>{text}</p>
      <p className="muted small">{lang === 'en' ? `Last attempt: ${at}` : `Dernier essai : ${at}`}</p>
      <button type="button" className="ghost no-print" disabled={pending || left > 0} onClick={() => start(() => router.refresh())}>
        {pending ? '…' : left > 0 ? (lang === 'en' ? `Try again in ${left} s` : `Réessayer dans ${left} s`) : lang === 'en' ? 'Try again' : 'Réessayer'}
      </button>
    </div>
  );
}
