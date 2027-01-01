'use client';

// A message to the whole team, or to the people ticked.
import { keptFileName } from '@/lib/domain/field-limits';
import { CutNotice } from './CutNotice';
import { plain } from '@/lib/domain/format';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/core/i18n';

export function MessageForm({ lang, screen, people }: { lang: Lang; screen: string; people: Array<{ id: string; name: string; roleLabel?: string; placeLabel?: string; jobLabel?: string }> }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const router = useRouter();
  // The same key until a post is known to be done: a second try after a lost answer does not post twice.
  const attempt = useRef('');
  const [text, setText] = useState('');
  const [to, setTo] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ name: string; type: string; data: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const tooBig = t('Pièce jointe : PNG, JPEG ou PDF, 300 Ko au plus.', 'Attachment: PNG, JPEG or PDF, 300 KB at most.');
  function pickFile(f: File | undefined) {
    setSaid(null); setFile(null);
    if (!f) return;
    if (f.size > 300 * 1024 || !['image/png', 'image/jpeg', 'application/pdf'].includes(f.type)) { if (picker.current) picker.current.value = ''; return setSaid({ ok: false, text: tooBig }); }
    const reader = new FileReader();
    reader.onload = () => setFile({ name: f.name, type: f.type, data: String(reader.result) });
    reader.readAsDataURL(f);
  }
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setSaid(null);
    attempt.current ||= crypto.randomUUID();
    const res = await fetch('/api/staff/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ once: attempt.current, text, to, forMerchant: screen, ...(file ? { file } : {}) }) }).catch(() => null);
    const j = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    setBusy(false);
    if (!res?.ok) return setSaid({ ok: false, text: j.error ?? t('Pas de réseau, ou serveur injoignable. Rien n’est confirmé.', 'No network, or the server cannot be reached. Nothing is confirmed.') });
    setSaid({ ok: true, text: to.length ? t(`Message publié pour ${plain(lang, to.length)} personne(s).`, `Message posted to ${plain(lang, to.length)} person(s).`) : t('Message publié pour toute l’équipe.', 'Message posted to the whole team.') });
    attempt.current = ''; setText(''); setTo([]); setFile(null); if (picker.current) picker.current.value = ''; router.refresh();
  }
  return (
    <form onSubmit={send} className="api-form">
      <CutNotice lang={lang} rules={{ text: { max: 500, how: 'refused' } }}><div className="field" style={{ width: '100%' }}>
        <label htmlFor="text">{t('Message', 'Message')} *</label>
        <textarea id="text" name="text" required rows={3} value={text} onChange={(e) => { setText(e.target.value); setSaid(null); }} />
      </div></CutNotice>
      <div className="row" style={{ gap: 8, margin: '6px 0' }}>
        {([['roleLabel', t('Rôle', 'Role')], ['placeLabel', t('Emplacement', 'Location')], ['jobLabel', t('Poste', 'Position')]] as const).flatMap(([field, word]) => [...new Set(people.map((p) => p[field]).filter(Boolean))].map((value) => {
          const ids = people.filter((p) => p[field] === value).map((p) => p.id);
          const all = ids.every((id) => to.includes(id));
          return <button key={`${field}:${value}`} type="button" className="ghost small" aria-pressed={all} onClick={() => setTo((now) => (all ? now.filter((x) => !ids.includes(x)) : [...new Set([...now, ...ids])]))}>{word} : {value} ({plain(lang, ids.length)})</button>;
        }))}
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
      <div className="field" style={{ width: '100%' }}>
        <label htmlFor="file">{t('Pièce jointe (image ou PDF, 300 Ko au plus, sans renseignement sensible)', 'Attachment (image or PDF, 300 KB at most, nothing sensitive)')}</label>
        <input ref={picker} id="file" type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => pickFile(e.target.files?.[0])} />
        {file && keptFileName(file.name, file.type) !== file.name && <p className="banner banner-warn" role="status" style={{ overflowWrap: 'anywhere' }}>{t(`Ce fichier sera joint sous le nom « ${keptFileName(file.name, file.type)} » : 60 caractères au plus avant l’extension, certains signes retirés.`, `This file will be attached as “${keptFileName(file.name, file.type)}”: 60 characters at most before the extension, some signs removed.`)}</p>}
      </div>
      <button type="submit" disabled={busy}>{busy ? '…' : t('Publier', 'Post')}</button>
      {said && <p className={said.ok ? 'form-ok' : 'form-error'} role={said.ok ? 'status' : 'alert'}>{said.text}</p>}
    </form>
  );
}
