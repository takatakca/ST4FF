'use client';
// Some refusals depend on what is already kept (an overlap, a time still to come by the server's clock, a break that
// falls outside). The server is asked without anything being written, and its answer is said before the person sends.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function ServerCheck({ lang, url, need, times, extra, longest, children }: { lang: 'fr' | 'en'; url: string; need: string[]; times: string[]; extra: Record<string, string | number>; longest?: number; children: ReactNode }) {
  const [said, setSaid] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const turn = useRef(0);
  const stop = () => { clearTimeout(timer.current); turn.current++; };
  useEffect(() => stop, []);
  function watch(e: FormEvent) {
    const form = (e.target as HTMLInputElement).form;
    if (!form) return;
    stop(); setSaid('');
    const mine = turn.current;
    const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v));
    // A name already announced as too long is not said twice.
    if (longest && (values.name ?? '').replace(/\s+/g, ' ').length > longest) return;
    // A half-typed time says nothing yet; the field's own notice covers a badly written one.
    if (need.some((name) => !values[name]) || times.some((name) => values[name] && !TIME.test(values[name]))) return;
    timer.current = setTimeout(async () => {
      // In a header, not in the address: who and at what hours does not belong in a server's list of addresses.
      const res = await fetch(url, { headers: { 'x-check': encodeURIComponent(JSON.stringify({ ...extra, ...values })) }, cache: 'no-store' }).catch(() => null);
      const j = res && !res.ok ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
      if (turn.current === mine) setSaid(j.error ?? '');
    }, 500);
  }
  return (
    <div onInput={watch} onReset={() => { stop(); setSaid(''); }} onSubmit={() => { stop(); setSaid(''); }}>
      {said && <p className="banner banner-warn" role="status" style={{ overflowWrap: 'anywhere' }}>{lang === 'en' ? 'Before sending: ' : 'Avant d’envoyer : '}{said}</p>}
      {children}
    </div>
  );
}
