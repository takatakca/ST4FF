// A screen left open while the browser moves to another business, person or role must not write (or download) under
// the new one: the screen says what it shows, and anything else is refused. Callers that send nothing are unaffected.
// A guard against a mistake, not an access control: the session alone still decides what a person may do.
import { fail } from '../core/http';
import { langFrom } from '../core/i18n';
import { sessionFromRequest, type Session } from '../core/session';

/** What a screen was drawn for. */
export const screenStamp = (s: Session | null) => (s ? `${s.merchantId}|${s.employeeId ?? ''}|${s.role ?? ''}` : '');

export function staleScreen(req: Request, shown: unknown, merchantId: string): Response | null {
  if (typeof shown !== 'string' || !shown || shown === screenStamp(sessionFromRequest(req))) return null;
  const en = langFrom(/(?:^|;\s*)lang=(fr|en)\b/.exec(req.headers.get('cookie') ?? '')?.[1], req.headers.get('accept-language')) === 'en';
  const what = shown.split('|')[0] !== merchantId
    ? (en ? 'This browser has moved to another business' : 'Ce navigateur est passé à un autre commerce')
    : (en ? 'The signed-in person or role has changed' : 'La personne ou le rôle connecté a changé');
  return fail(en ? `${what}: nothing was saved. Reload the page.` : `${what} : rien n’a été enregistré. Rechargez la page.`, 409);
}
