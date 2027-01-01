// A screen left open while the browser moves to another business must not write (or download) there: the screen says
// which business it shows, and a different one is refused. Callers that send nothing are unaffected. This is a guard
// against a mistake, not an access control: the session alone still decides what a person may do.
import { fail } from '../core/http';
import { langFrom } from '../core/i18n';

export function otherBusiness(req: Request, shown: unknown, merchantId: string): Response | null {
  if (typeof shown !== 'string' || !shown || shown === merchantId) return null;
  const lang = langFrom(/(?:^|;\s*)lang=(fr|en)\b/.exec(req.headers.get('cookie') ?? '')?.[1], req.headers.get('accept-language'));
  return fail(lang === 'en' ? 'This browser has moved to another business: nothing was saved. Reload the page.' : 'Ce navigateur est passé à un autre commerce : rien n’a été enregistré. Rechargez la page.', 409);
}
