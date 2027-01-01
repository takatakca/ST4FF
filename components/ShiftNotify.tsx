'use client';

// A notification from this browser for the coming shift, on request. Nothing is sent by a server: it appears only while
// an ST4FF page is open on this device.
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/core/i18n';

export function ShiftNotify({ lang, shiftId, text }: { lang: Lang; shiftId: string; text: string }) {
  const t = (fr: string, en: string) => (lang === 'en' ? en : fr);
  const [permission, setPermission] = useState('unsupported');
  useEffect(() => { if (typeof Notification !== 'undefined') setPermission(Notification.permission); }, []);
  useEffect(() => {
    if (permission !== 'granted') return;
    const key = `st4ff-reminded:${shiftId}`;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* this visit only */ }
    try { new Notification(text, { tag: key }); } catch { /* the banner on screen says it */ }
  }, [permission, shiftId, text]);
  if (permission === 'default') return <p className="no-print"><button type="button" className="ghost" onClick={() => void Notification.requestPermission().then(setPermission)}>{t('Me prévenir sur cet appareil', 'Notify me on this device')}</button></p>;
  if (permission === 'granted') return <p className="muted small no-print">{t('Notification activée tant qu’une page ST4FF est ouverte.', 'Notification on while an ST4FF page is open.')}</p>;
  return null;
}
