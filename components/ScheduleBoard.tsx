'use client';

// The week as a grid: drag a shift to another day or person. « Move » does the same with two lists, for touch screens
// and keyboards.
import { optionNames } from '@/lib/domain/option-name';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/core/i18n';

export interface Chip { id: string; employeeId: string; date: string; start: string; end: string }
export function ScheduleBoard({ lang, screen, days, people, shifts, marks }: { lang: Lang; screen: string; days: Array<{ date: string; label: string }>; people: Array<{ id: string; name: string; gone?: boolean }>; shifts: Chip[]; marks: Record<string, string> }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const router = useRouter();
  const [moving, setMoving] = useState<Chip | null>(null);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // The two lists open above the table: go to them (which also scrolls them into view), and come back afterwards to
  // the button that was used, or to the answer once the shift has moved.
  const list = useRef<HTMLSelectElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (moving) list.current?.focus(); }, [moving]);
  // Where the person pressed « Déplacer »: the board can be long, and they stay there once the shift has moved. The
  // answer is pinned under the top bar. Applied again when the moved table arrives.
  const leftAt = useRef<number | null>(null);
  useEffect(() => { if (said) answer.current?.focus({ preventScroll: true }); }, [said]);
  useEffect(() => { if (said && leftAt.current !== null) window.scrollTo({ top: leftAt.current, behavior: 'instant' }); }, [said, shifts]);
  // Said before « Confirmer »: the server is asked about the chosen day and person, and writes nothing.
  const [warn, setWarn] = useState('');
  const turn = useRef(0);
  async function ask(shiftId: string, form: HTMLFormElement) {
    const mine = ++turn.current;
    setWarn('');
    const f = new FormData(form);
    const check = { shiftId, date: String(f.get('date')), employeeId: String(f.get('employeeId')), forMerchant: screen };
    const res = await fetch('/api/staff/schedule/move', { headers: { 'x-check': encodeURIComponent(JSON.stringify(check)) }, cache: 'no-store' }).catch(() => null);
    const j = res && !res.ok ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    if (turn.current === mine) setWarn(j.error ?? '');
  }
  // Who can receive a shift: a person no longer in Clover keeps a row, so their shifts are seen, but gets none.
  const here = people.filter((p) => !p.gone);
  const close = () => { setMoving(null); requestAnimationFrame(() => opener.current?.focus()); };
  async function move(shiftId: string, date: string, employeeId: string) {
    if (busy) return;
    const s = shifts.find((x) => x.id === shiftId);
    if (!s || (s.date === date && s.employeeId === employeeId)) return close();
    // Dropped by hand: the place is where the page is now.
    if (!moving) leftAt.current = window.scrollY;
    setBusy(true); setSaid(null);
    const res = await fetch('/api/staff/schedule/move', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shiftId, date, employeeId, forMerchant: screen }) }).catch(() => null);
    const j = res ? ((await res.json().catch(() => ({}))) as { error?: string; name?: string }) : {};
    // « janv. » already ends with a point.
    const where = (days.find((d) => d.date === date)?.label ?? date).replace(/\.$/, '');
    setBusy(false); setMoving(null);
    setSaid(res?.ok ? { ok: true, text: t(`Quart déplacé : ${j.name}, ${where}.`, `Shift moved: ${j.name}, ${where}.`) }
      : { ok: false, text: j.error ?? t('Pas de réseau, ou serveur injoignable. Rien n’est confirmé.', 'No network, or the server cannot be reached. Nothing is confirmed.') });
    if (res?.ok) router.refresh();
  }
  const cell = { border: '1px solid rgba(255,255,255,.12)', verticalAlign: 'top', padding: 6, minWidth: 96 } as const;
  return (
    <div>
      {said && <p ref={answer} tabIndex={-1} className={said.ok ? 'form-ok' : 'form-error'} role={said.ok ? 'status' : 'alert'} style={{ position: 'sticky', top: 76, zIndex: 15, background: 'var(--navy)', padding: 8 }}>{said.text}</p>}
      {moving && (
        <form className="row" style={{ alignItems: 'end', marginBottom: 10 }} onChange={(e) => void ask(moving.id, e.currentTarget)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void move(moving.id, String(f.get('date')), String(f.get('employeeId'))); }}>
          <div className="field"><label htmlFor="mv-date">{t(`Déplacer ${moving.start} → ${moving.end} au`, `Move ${moving.start} → ${moving.end} to`)}</label><select ref={list} id="mv-date" name="date" defaultValue={moving.date}>{days.map((d) => <option key={d.date} value={d.date}>{d.label}</option>)}</select></div>
          <div className="field"><label htmlFor="mv-who">{t('Pour', 'For')}</label><select id="mv-who" name="employeeId" required defaultValue={people.some((p) => p.id === moving.employeeId && !p.gone) ? moving.employeeId : ''}>{people.every((p) => p.id !== moving.employeeId || p.gone) && <option value="">{t('Choisir…', 'Choose…')}</option>}{here.map((p) => <option key={p.id} value={p.id}>{optionNames(here.map((x) => x.name)).name(p.name)}</option>)}</select></div>
          {warn && <p className="banner banner-warn" role="status" style={{ width: '100%', margin: 0 }}>{t('Avant de confirmer : ', 'Before confirming: ')}{warn}</p>}
          <button type="submit" disabled={busy}>{t('Confirmer', 'Confirm')}</button>
          <button type="button" className="ghost" onClick={close}>{t('Laisser là', 'Leave it')}</button>
        </form>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr><th style={cell}>{t('Employé', 'Employee')}</th>{days.map((d) => <th key={d.date} style={cell}>{d.label}</th>)}</tr></thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <th scope="row" style={{ ...cell, textAlign: 'left' }}>{p.name}</th>
                {days.map((d) => (
                  <td key={d.date} style={cell} data-day={d.date} data-who={p.id}
                    onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void move(e.dataTransfer.getData('text/plain'), d.date, p.id); }}>
                    {shifts.filter((s) => s.employeeId === p.id && s.date === d.date).map((s) => (
                      <div key={s.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', s.id)} className="card" style={{ padding: 6, marginBottom: 4, cursor: 'grab' }}>
                        <div className="small">{s.start} → {s.end}</div>
                        <button type="button" className="ghost small" aria-label={t(`Déplacer le quart de ${p.name}, ${d.label}, ${s.start} → ${s.end}`, `Move ${p.name}’s shift, ${d.label}, ${s.start} → ${s.end}`)} onClick={(e) => { opener.current = e.currentTarget; leftAt.current = window.scrollY; setSaid(null); turn.current++; setWarn(''); setMoving({ ...s }); }}>{t('Déplacer', 'Move')}</button>
                      </div>
                    ))}
                    {marks[`${p.id}|${d.date}`] && <div className="muted small">{marks[`${p.id}|${d.date}`]}</div>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
