'use client';
// A value the server would refuse is said while it is typed, before anything is sent. Nothing is changed or blocked.
import { useState, type FormEvent, type ReactNode } from 'react';
import { problem, type Check, type Problem } from '@/lib/domain/bounds';

export function BoundNotice({ lang, rules, children }: { lang: 'fr' | 'en'; rules: Record<string, Check | Check[]>; children: ReactNode }) {
  const [notes, setNotes] = useState<Array<[string, string]>>([]);
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const n = (v: number) => v.toLocaleString(lang === 'en' ? 'en-CA' : 'fr-CA');
  function say(p: Problem): string {
    switch (p.code) {
      case 'number': return t('écrivez un nombre, par exemple 17,50.', 'type a number, for example 17.50.');
      case 'range': return p.int ? t(`un nombre entier de ${n(p.min)} à ${n(p.max)}.`, `a whole number from ${n(p.min)} to ${n(p.max)}.`) : p.oneDecimal ? t(`de ${n(p.min)} à ${n(p.max)}, une décimale au plus.`, `from ${n(p.min)} to ${n(p.max)}, one decimal at most.`) : t(`de ${n(p.min)} à ${n(p.max)}.`, `from ${n(p.min)} to ${n(p.max)}.`);
      case 'time': return t('l’heure s’écrit HH:MM, par exemple 09:00.', 'write the time as HH:MM, for example 09:00.');
      case 'tooOld': return t(`pas plus de ${p.days} jours dans le passé.`, `no more than ${p.days} days in the past.`);
      case 'before': return t('la fin ne peut pas précéder le début.', 'the end cannot be before the start.');
      case 'tooLong': return t(`une entrée couvre au plus ${p.days} jours.`, `one entry covers at most ${p.days} days.`);
      case 'same': return t('la fin doit différer du début.', 'the end must differ from the start.');
      case 'hours': return t(`un quart dure au plus ${p.max} heures.`, `a shift is ${p.max} hours at most.`);
      case 'outside': return t('la pause doit tenir dans le quart.', 'the break must be inside the shift.');
      case 'pair': return t('donnez les deux, ou aucun.', 'give both, or neither.');
      case 'https': return p.host ? t(`une adresse https sur ${p.host}.`, `an https address on ${p.host}.`) : t('une adresse qui commence par https://', 'an address that starts with https://');
    }
  }
  function watch(e: FormEvent) {
    const form = (e.target as HTMLInputElement).form;
    if (!form) return;
    const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]));
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    setNotes(Object.entries(rules).flatMap(([name, check]) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | null;
      // A field may have several checks: the first that fails is said.
      const p = el && [check].flat().map((one) => problem(one, values, name, today)).find(Boolean);
      if (!p) return [];
      const label = (el.labels?.[0]?.textContent ?? name).replace(/\s*\*\s*$/, '').replace(/\s*\([^)]*\)/g, '').trim();
      return [[name, t(`« ${label} » : ${say(p)}`, `“${label}”: ${say(p)}`)] as [string, string]];
    }));
  }
  return (
    <div onInput={watch} onReset={() => setNotes([])}>
      {notes.map(([name, text]) => <p key={name} className="banner banner-warn" role="status" style={{ overflowWrap: 'anywhere' }}>{text}</p>)}
      {children}
    </div>
  );
}
