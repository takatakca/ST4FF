'use client';

// The payroll file can take a while to prepare: say so with the time elapsed, send it once, allow giving up, and
// keep a link to the file when it is ready (the same route as before; nothing else is sent anywhere).
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/core/i18n';

const GIVE_UP_MS = 180_000;

export function ExportButtons({ lang, business, csv, json }: { lang: Lang; business: string; csv: string; json: string }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<{ href: string; name: string } | null>(null);
  const running = useRef<AbortController | null>(null);
  const why = useRef<'user' | 'slow' | null>(null);

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.href); }, [file]);

  async function get(url: string) {
    if (running.current) return; // one preparation at a time, whatever the number of taps
    const control = new AbortController();
    running.current = control; why.current = null;
    setBusy(true); setSeconds(0); setMessage(''); setFile(null);
    const timer = setTimeout(() => { why.current = 'slow'; control.abort(); }, GIVE_UP_MS);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: control.signal, headers: { 'x-for-merchant': business } });
      if (!res.ok) {
        const j = await res.json().catch(() => ({})) as { error?: string };
        setMessage(j.error ?? t('Le fichier n’a pas pu être préparé. Réessayez.', 'The file could not be prepared. Try again.'));
        return;
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'paie';
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = href; a.download = name; a.click();
      setFile({ href, name });
    } catch {
      setMessage(why.current === 'user' ? t('Annulé. Aucun fichier n’a été enregistré.', 'Cancelled. No file was saved.')
        : why.current === 'slow' ? t('Abandon après 3 minutes : Clover est trop lent. Réessayez plus tard ou choisissez moins de semaines.', 'Given up after 3 minutes: Clover is too slow. Try later or choose fewer weeks.')
          : t('Pas de réponse (réseau). Réessayez.', 'No answer (network). Try again.'));
    } finally {
      clearTimeout(timer); running.current = null; setBusy(false);
    }
  }

  return (
    <div className="no-print">
      <div className="row">
        <button type="button" disabled={busy} onClick={() => get(csv)}>CSV</button>
        <button type="button" className="ghost" disabled={busy} onClick={() => get(json)}>JSON</button>
        {busy && <button type="button" className="ghost" onClick={() => { why.current = 'user'; running.current?.abort(); }}>{t('Annuler', 'Cancel')}</button>}
      </div>
      {busy && <p className="muted small" role="status">{t(`Préparation du fichier… ${seconds} s. Gardez cet écran ouvert.`, `Preparing the file… ${seconds} s. Keep this screen open.`)}</p>}
      {message && <p className="form-error" role="alert">{message}</p>}
      {file && <p className="form-ok" role="status">{t('Fichier prêt : ', 'File ready: ')}<a href={file.href} download={file.name}>{file.name}</a></p>}
    </div>
  );
}
