'use client';

// Seven days, each on or off, with optional hours. Saved in one step.
import { useState } from 'react';
import type { Lang } from '@/lib/core/i18n';
import type { Day } from '@/lib/domain/availability';

const NAMES = { fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };

export function AvailabilityForm({ lang, screen, saved }: { lang: Lang; screen: string; saved: Day[] | null }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [days, setDays] = useState<Day[]>(saved ?? Array.from({ length: 7 }, () => ({ on: true, from: '', to: '' })));
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (i: number, change: Partial<Day>) => { setDays((all) => all.map((d, k) => (k === i ? { ...d, ...change } : d))); setSaid(null); };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await fetch('/api/staff/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ days, forMerchant: screen }) }).catch(() => null);
    const j = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    setBusy(false);
    setSaid(res?.ok ? { ok: true, text: t('Disponibilités enregistrées.', 'Availability saved.') }
      : { ok: false, text: j.error ?? t('Pas de réseau, ou serveur injoignable. Rien n’est confirmé.', 'No network, or the server cannot be reached. Nothing is confirmed.') });
  }
  return (
    <form onSubmit={save}>
      {days.map((d, i) => (
        <fieldset key={i} style={{ border: 0, padding: '8px 0', margin: 0, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <legend className="sr-only" style={{ position: 'absolute', left: -9999 }}>{NAMES[lang === 'en' ? 'en' : 'fr'][i]}</legend>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 130 }}>
            <input type="checkbox" checked={d.on} onChange={(e) => set(i, { on: e.target.checked })} style={{ width: 22, height: 22 }} />
            <span>{NAMES[lang === 'en' ? 'en' : 'fr'][i]}</span>
          </label>
          {d.on ? (
            <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="time" style={{ width: 130 }} aria-label={t('À partir de', 'From')} value={d.from} onChange={(e) => set(i, { from: e.target.value })} />
              <span aria-hidden="true">→</span>
              <input type="time" style={{ width: 130 }} aria-label={t('Jusqu’à', 'Until')} value={d.to} onChange={(e) => set(i, { to: e.target.value })} />
            </span>
          ) : <span className="muted">{t('Pas disponible', 'Not available')}</span>}
          {d.on && d.from && d.to && d.from >= d.to && <p className="banner banner-warn" role="status" style={{ width: '100%', margin: 0 }}>{NAMES[lang === 'en' ? 'en' : 'fr'][i]}{t(' : la fin doit suivre le début.', ': the end must be after the start.')}</p>}
        </fieldset>
      ))}
      <p className="muted small">{t('Heures vides : toute la journée.', 'Empty hours: the whole day.')}</p>
      <button type="submit" disabled={busy}>{busy ? '…' : t('Enregistrer mes disponibilités', 'Save my availability')}</button>
      {said && <p className={said.ok ? 'form-ok' : 'form-error'} role={said.ok ? 'status' : 'alert'}>{said.text}</p>}
    </form>
  );
}
