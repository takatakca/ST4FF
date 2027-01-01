import type { Lang } from '../core/i18n';

const NOT_SENT = /^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?)$/;
const NO_ANSWER = /^HTTP \d{3}$/;

/** Browser and network jargon in a sentence; anything else is kept as it is. */
export function plainWords(lang: Lang, message: string): string {
  if (NOT_SENT.test(message)) return lang === 'en' ? 'No network, or the server cannot be reached. Nothing is confirmed: check before trying again.' : 'Pas de réseau, ou serveur injoignable. Rien n’est confirmé : vérifiez avant de recommencer.';
  if (NO_ANSWER.test(message)) return lang === 'en' ? 'The server did not answer properly. Nothing is confirmed: check before trying again.' : 'Le serveur n’a pas répondu correctement. Rien n’est confirmé : vérifiez avant de recommencer.';
  return message;
}
