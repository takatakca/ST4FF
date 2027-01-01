// What the shared layer answers (in English, or nothing at all when something breaks) is said in the person's
// language by the app's own routes. The shared layer itself is not changed, and the status stays the same.
import { langFrom, type Lang } from '../core/i18n';

const ROLES: Record<string, string> = { Employee: 'Employé', Manager: 'Gérant', Admin: 'Administrateur', Owner: 'Propriétaire' };

const KNOWN: Array<[RegExp, (m: RegExpMatchArray) => string, ((m: RegExpMatchArray) => string)?]> = [
  [/^Your role \((\w+)\) cannot do this; (\w+) or higher can\./, (m) => `Votre rôle (${ROLES[m[1]] ?? m[1]}) ne permet pas cette action : il faut ${ROLES[m[2]] ?? m[2]} ou plus. Le propriétaire peut le changer dans Compte → Actions autorisées.`],
  [/^Not signed in/, () => 'Vous n’êtes plus connecté : rouvrez l’application depuis votre tableau de bord Clover.'],
  [/^This merchant is not connected/, () => 'Ce commerce n’est plus relié : rouvrez l’application depuis Clover.'],
  [/^Unknown or revoked device key/, () => 'Clé d’appareil inconnue ou révoquée.'],
  [/^This feature is part of the (VIP|Premium) plan/, (m) => `Cette fonction fait partie du forfait ${m[1]}.`],
];

const BROKEN = {
  fr: 'Le serveur n’a pas pu terminer. Rien n’est confirmé : rechargez la page et vérifiez avant de recommencer.',
  en: 'The server could not finish. Nothing is confirmed: reload the page and check before trying again.',
};

export function inWords(lang: Lang, message: string): string {
  if (lang === 'en') return message;
  for (const [pattern, fr] of KNOWN) { const m = message.match(pattern); if (m) return fr(m); }
  return message;
}

const langOf = (req: Request) => langFrom(/(?:^|;\s*)lang=(fr|en)\b/.exec(req.headers.get('cookie') ?? '')?.[1], req.headers.get('accept-language'));

/** An error followed from a plain link is shown by the browser as it is: a sentence, not JSON. */
const answer = (req: Request, status: number, body: Record<string, unknown>) =>
  req.headers.get('accept')?.includes('text/html')
    ? new Response(String(body.error), { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
    : Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export const spoken = (handler: (req: Request) => Promise<Response>) => async (req: Request): Promise<Response> => {
  const lang = langOf(req);
  let res: Response;
  try {
    res = await handler(req);
  } catch (e) {
    console.error(e); // the detail is for the server log only
    return answer(req, 500, { ok: false, error: BROKEN[lang] });
  }
  if (res.ok || !res.headers.get('content-type')?.includes('application/json')) return res;
  const body = (await res.clone().json().catch(() => null)) as Record<string, unknown> | null;
  return body && typeof body.error === 'string' ? answer(req, res.status, { ...body, error: inWords(lang, body.error) }) : res;
};
