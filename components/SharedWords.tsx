'use client';

// The shared form shows what the browser said when nothing could be sent (« Failed to fetch », « HTTP 502 »). On the
// app's own screens those words are replaced where they appear; the shared form itself is not changed. Only the
// text node's value is rewritten, so React keeps owning it.
import { useEffect } from 'react';
import type { Lang } from '@/lib/core/i18n';
import { plainWords } from '@/lib/domain/plain-words';

export function SharedWords({ lang }: { lang: Lang }) {
  useEffect(() => {
    const fix = () => {
      for (const el of Array.from(document.querySelectorAll('.form-error'))) {
        const node = el.firstChild;
        if (node?.nodeType !== Node.TEXT_NODE || el.childNodes.length !== 1) continue;
        const said = plainWords(lang, node.nodeValue ?? '');
        if (said !== node.nodeValue) node.nodeValue = said;
      }
    };
    const watch = new MutationObserver(fix);
    watch.observe(document.body, { subtree: true, childList: true, characterData: true });
    fix();
    return () => watch.disconnect();
  }, [lang]);
  return null;
}
