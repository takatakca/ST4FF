'use client';
// A field that keeps only so much says so while it is being typed, before anything is sent: nothing is cut in silence.
// The browser's own `maxLength` drops the rest of a pasted text without a word, so the fields watched here have none.
import { useState, type FormEvent, type ReactNode } from 'react';
import { keptAs, type Rule } from '@/lib/domain/field-limits';

export function CutNotice({ lang, rules, children }: { lang: 'fr' | 'en' | 'es'; rules: Record<string, Rule>; children: ReactNode }) {
  const [typed, setTyped] = useState<Record<string, { value: string; label: string }>>({});
  const t = (fr: string, en: string, es: string) => (lang === 'en' ? en : lang === 'es' ? es : fr);
  function watch(e: FormEvent) {
    const el = e.target as HTMLInputElement;
    if (!Object.hasOwn(rules, el.name)) return;
    const label = (el.labels?.[0]?.textContent ?? el.name).replace(/\s*\*\s*$/, '').replace(/\s*\([^)]*\)/, '').trim();
    setTyped((all) => ({ ...all, [el.name]: { value: el.value, label } }));
  }
  const notes = Object.entries(typed).flatMap(([name, { value, label }]) => {
    const rule = rules[name];
    const result = keptAs(rule, value);
    if (result === null) return [];
    if (rule.how === 'refused') return [[name, t(`« ${label} » : ${result.over} caractère(s) de trop (${rule.max} au plus). Raccourcissez avant d’envoyer.`, `“${label}”: ${result.over} character(s) too many (${rule.max} at most). Shorten it before sending.`, `«${label}»: ${result.over} carácter(es) de más (${rule.max} como máximo). Acórtelo antes de enviar.`)] as const];
    // A long text is shown by its end only: where it stops is what matters, and a wall of text would hide the field.
    const end = result.kept.length > 60 ? `…${result.kept.slice(-40)}` : result.kept;
    return [[name, result.kept
      ? t(`« ${label} » sera gardé ainsi : « ${end} » (${rule.max} caractères au plus).`, `“${label}” will be kept as: “${end}” (${rule.max} characters at most).`, `«${label}» se guardará así: «${end}» (${rule.max} caracteres como máximo).`)
      : t(`« ${label} » : rien de ce texte ne sera gardé.`, `“${label}”: none of this text will be kept.`, `«${label}»: no se guardará nada de este texto.`)] as const];
  });
  return (
    <div onInput={watch} onReset={() => setTyped({})}>
      {notes.map(([name, text]) => <p key={name} className="banner banner-warn" role="status" style={{ overflowWrap: 'anywhere' }}>{text}</p>)}
      {children}
    </div>
  );
}
