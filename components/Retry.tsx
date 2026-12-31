'use client';

// « Réessayer » on a screen that could not read something: the page is asked again from the server, once at a time.
// The time shown is when the server last tried, so a second failure is visibly a new attempt.
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import type { Lang } from '@/lib/core/i18n';

export function Retry({ text, at, lang }: { text: string; at: string; lang: Lang }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="banner banner-warn" role="alert">
      <p style={{ margin: 0 }}>{text}</p>
      <p className="muted small">{lang === 'en' ? `Last attempt: ${at}` : `Dernier essai : ${at}`}</p>
      <button type="button" className="ghost no-print" disabled={pending} onClick={() => start(() => router.refresh())}>{pending ? '…' : lang === 'en' ? 'Try again' : 'Réessayer'}</button>
    </div>
  );
}
