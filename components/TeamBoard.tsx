'use client';

// The team device screen: paste the device key once, then the team's messages show and refresh every minute.
// The key stays on this device only; revoking it in Account → Devices cuts the screen off.
import { dayLabel, plain } from '@/lib/domain/format';
import { useCallback, useEffect, useState, type FormEvent, useRef } from 'react';

interface Msg { id: string; text: string; author: string; at: string; file?: { name: string } }
interface Day { date: string; shifts: Array<{ name: string; start: string; end: string; off: boolean; place?: string }>; off: string[] }
const STORE = 'st4ff-device-key';
const read = () => { try { return localStorage.getItem(STORE) ?? ''; } catch { return ''; } };
const write = (v: string) => { try { if (v) localStorage.setItem(STORE, v); else localStorage.removeItem(STORE); } catch { /* kept for this visit only */ } };

export function TeamBoard({ lang }: { lang: 'fr' | 'en' }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [key, setKey] = useState('');
  const [list, setList] = useState<Msg[] | null>(null);
  const [error, setError] = useState('');
  const [days, setDays] = useState<Day[] | null>(null);
  const [weekError, setWeekError] = useState('');
  // When what is on screen was read: a board on the wall must not pass old content for today's.
  const [readAt, setReadAt] = useState('');
  const [busy, setBusy] = useState(false);
  const clock = () => new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit' });
  const retry = async () => { setBusy(true); await load(key); setBusy(false); };

  // One reading at a time per key: a slow answer must not pile up with the next minute's. A device moved to another
  // business while a reading is on its way must never show (or act on) what the first key answers.
  const reading = useRef('');
  const current = useRef(key);
  current.current = key;
  const load = useCallback(async (k: string) => {
    if (reading.current === k) return;
    reading.current = k;
    try { await read_(k); } finally { if (reading.current === k) reading.current = ''; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  const read_ = async (k: string) => {
    const res = await fetch('/api/staff/messages', { headers: { authorization: `Bearer ${k}` }, cache: 'no-store', signal: AbortSignal.timeout(25_000) }).catch(() => null);
    if (current.current !== k) return;
    if (!res) return setError(t('Pas de réponse (réseau ou serveur lent). Nouvel essai dans une minute.', 'No answer (network or slow server). Trying again in a minute.'));
    if (res.status === 401) { write(''); setKey(''); setList(null); setDays(null); setWeekError(''); setReadAt(''); return setError(t('Clé inconnue ou révoquée.', 'Unknown or revoked key.')); }
    if (res.status === 402) return setError(t('Les messages d’équipe demandent le forfait Premium.', 'Team messages need the Premium plan.'));
    const j = await res.json().catch(() => ({}));
    if (current.current !== k) return;
    if (!res.ok) return setError(j.error ?? t('Messages indisponibles pour le moment. Nouvel essai dans une minute.', 'Messages are unavailable right now. Trying again in a minute.'));
    setError(''); setList(j.messages ?? []); setReadAt(clock());
    const week = await fetch('/api/staff/team-week', { headers: { authorization: `Bearer ${k}` }, cache: 'no-store', signal: AbortSignal.timeout(25_000) }).catch(() => null);
    const w = week ? await week.json().catch(() => ({})) : {};
    if (current.current !== k) return;
    if (week?.ok) { setDays(w.days ?? []); setWeekError(''); } else setWeekError(t('Horaire indisponible pour le moment.', 'Schedule unavailable right now.'));
  };

  useEffect(() => { setKey(read()); }, []);
  useEffect(() => {
    if (!key) return;
    void load(key);
    const id = setInterval(() => void load(key), 60_000);
    return () => clearInterval(id);
  }, [key, load]);

  // The form or the button used disappears on connect/disconnect: keep the keyboard on the page title.
  const title = useRef<HTMLHeadingElement>(null);
  const was = useRef<boolean | null>(null);
  useEffect(() => { const on = !!key; if (was.current !== null && was.current !== on) title.current?.focus(); was.current = on; }, [key]);
  function connect(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // A pasted key often brings quotes, spaces or a line break: a key has none.
    const v = String(new FormData(e.currentTarget).get('key') ?? '').replace(/[\s"'«»“”]/g, '');
    if (!v.startsWith('dk_')) return setError(t('La clé d’appareil commence par dk_.', 'The device key starts with dk_.'));
    write(v); setError(''); setKey(v);
  }

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 20 , overflowWrap: 'anywhere' }}>
      <h1 ref={title} tabIndex={-1}>{t('Équipe', 'Team')}</h1>
      {error && <p className="banner banner-warn" role="alert">{error}{key && readAt ? t(` Affiché tel que lu à ${readAt}.`, ` Shown as read at ${readAt}.`) : ''}</p>}
      {key && (error || weekError) && <button type="button" className="ghost" disabled={busy} onClick={retry}>{busy ? '…' : t('Réessayer maintenant', 'Try again now')}</button>}
      {!key ? (
        <form onSubmit={connect} className="api-form">
          <p className="muted">{t('Collez la clé créée dans Compte → Appareils (type « Appareil d’équipe »).', 'Paste the key made in Account → Devices (kind “Team device”).')}</p>
          <div className="row"><div className="field"><label htmlFor="key">{t('Clé d’appareil', 'Device key')}</label><input id="key" name="key" type="password" autoComplete="off" required /></div><button type="submit">{t('Brancher', 'Connect')}</button></div>
        </form>
      ) : (
        <>
          <h2>{t('Messages', 'Messages')}</h2>
          {list === null ? <p className="muted">{t('Chargement…', 'Loading…')}</p>
            : list.length === 0 ? <p className="muted">{t('Aucun message.', 'No message.')}</p>
              : list.map((m) => <article key={m.id} className="card" style={{ marginBottom: 12, padding: 16 , overflowWrap: 'anywhere' }}><p style={{ fontSize: 22, margin: 0 }}>{m.text}</p>{m.file && <p className="muted small">{t('Pièce jointe : à voir dans l’application.', 'Attachment: see it in the app.')}</p>}<p className="muted small">{m.author} · {new Date(m.at).toLocaleString(lang === 'en' ? 'en-CA' : 'fr-CA', { dateStyle: 'medium', timeStyle: 'short' })}</p></article>)}
          <h2>{t('Horaire de la semaine', 'This week’s schedule')}</h2>
          {weekError && <p className="banner banner-warn" role="alert">{weekError}</p>}
          {days === null ? (!weekError && <p className="muted">{t('Chargement…', 'Loading…')}</p>)
            : days.every((d) => !d.shifts.length && !d.off.length) ? <p className="muted">{t('Aucun quart prévu cette semaine.', 'No shift planned this week.')}</p>
              : days.filter((d) => d.shifts.length || d.off.length).map((d) => (
                <article key={d.date} className="card" style={{ marginBottom: 12, padding: 16 , overflowWrap: 'anywhere' }}>
                  <h3 style={{ margin: '0 0 8px' }}>{dayLabel(lang, d.date, true)}</h3>
                  {(() => {
                    const rows = d.shifts.map((s, i) => <p key={i} style={{ fontSize: 20, margin: '4px 0' }}>{s.name}{t(' : ', ': ')}{s.start} → {s.end}{s.place && ` · ${s.place}`}{s.off && <strong> · {t('En congé', 'Time off')}</strong>}</p>);
                    // A long day other than today is folded: the board stays readable from across the room.
                    return d.shifts.length <= 30 || d.date === new Date().toLocaleDateString('en-CA') ? rows : <details><summary style={{ padding: '10px 0', fontSize: 20, cursor: 'pointer' }}>{t(`${plain(lang, d.shifts.length)} quarts`, `${plain(lang, d.shifts.length)} shifts`)}</summary>{rows}</details>;
                  })()}
                  {d.off.length > 0 && <p className="muted" style={{ margin: '4px 0' }}>{t('En congé : ', 'Time off: ')}{d.off.join(', ')}</p>}
                </article>
              ))}
          <button type="button" className="ghost" onClick={() => { write(''); setKey(''); setList(null); setDays(null); setError(''); setWeekError(''); setReadAt(''); }}>{t('Débrancher cet appareil', 'Disconnect this device')}</button>
        </>
      )}
    </main>
  );
}
