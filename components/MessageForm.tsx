'use client';

// A message to the whole team, or to the people ticked.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/core/i18n';

export function MessageForm({ lang, screen, people }: { lang: Lang; screen: string; people: Array<{ id: string; name: string }> }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const router = useRouter();
  const [text, setText] = useState('');
  const [to, setTo] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setSaid(null);
    const res = await fetch('/api/staff/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, to, forMerchant: screen }) }).catch(() => null);
    const j = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    setBusy(false);
    if (!res?.ok) return setSaid({ ok: false, text: j.error ?? t('Pas de réseau, ou serveur injoignable. Rien n’est confirmé.', 'No network, or the server cannot be reached. Nothing is confirmed.') });
    setSaid({ ok: true, text: to.length ? t(`Message publié pour ${to.length} personne(s).`, `Message posted to ${to.length} person(s).`) : t('Message publié pour toute l’équipe.', 'Message posted to the whole team.') });
    setText(''); setTo([]); router.refresh();
  }
  return (
    <form onSubmit={send} className="api-form">
      <div className="field" style={{ width: '100%' }}>
        <label htmlFor="text">{t('Message', 'Message')} *</label>
        <textarea id="text" name="text" required rows={3} maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setSaid(null); }} />
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: '8px 0' }}>
        <legend className="muted small">{t('Pour qui ? Rien de coché : toute l’équipe, appareils compris.', 'For whom? Nothing ticked: the whole team, devices included.')}</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, maxHeight: 180, overflowY: 'auto', padding: '6px 0' }}>
          {people.map((p) => (
            <label key={p.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={to.includes(p.id)} onChange={(e) => setTo((all) => (e.target.checked ? [...all, p.id] : all.filter((x) => x !== p.id)))} style={{ width: 22, height: 22 }} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={busy}>{busy ? '…' : t('Publier', 'Post')}</button>
      {said && <p className={said.ok ? 'form-ok' : 'form-error'} role={said.ok ? 'status' : 'alert'}>{said.text}</p>}
    </form>
  );
}
