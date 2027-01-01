// Premium — the first days of a person already added in Clover: a checklist, documents asked and received (their
// status only, never the document), and the safety points the person says they were shown. Fixed lists, no free text,
// no health answer, no identifier.
import { readOnlyMerchants } from '../app';
import { getMerchant, merchantTier } from '../clover/oauth';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { queue } from './outbox';
import { employees } from './staff';

export const ONBOARDING = 'onboarding';
export const STEPS = {
  access: ['Accès et code Clover remis', 'Clover access and code given'],
  tour: ['Visite des lieux', 'Tour of the premises'],
  duties: ['Tâches du poste montrées', 'Duties of the job shown'],
  uniform: ['Tenue ou équipement remis', 'Uniform or equipment given'],
  schedule: ['Horaire expliqué', 'Schedule explained'],
} as const;
export const DOCS = {
  tax: ['Formulaires d’impôt (fédéral et Québec)', 'Tax forms (federal and Québec)'],
  policy: ['Politique interne signée', 'Signed workplace policy'],
  emergency: ['Personne à joindre en cas d’urgence', 'Emergency contact'],
  training: ['Attestations de formation', 'Training certificates'],
} as const;
export const SAFETY = {
  exits: ['Je sais où sont les sorties de secours.', 'I know where the emergency exits are.'],
  extinguisher: ['Je sais où est l’extincteur.', 'I know where the fire extinguisher is.'],
  first_aid: ['Je sais où est la trousse de premiers soins.', 'I know where the first aid kit is.'],
  report: ['Je sais à qui signaler un danger ou un accident.', 'I know whom to tell about a hazard or an accident.'],
  products: ['On m’a montré comment manipuler les produits nettoyants.', 'I was shown how to handle cleaning products.'],
} as const;
/** 'handed': the person says they gave it in; only a manager marks it received. No file is kept either way. */
export type DocState = 'asked' | 'handed' | 'received';
export interface Onboarding { employeeId: string; startedAt: string; steps: Record<string, string>; docs: Record<string, DocState>; safety: Record<string, string> }
type Result = { ok: true } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });
const id = (mid: string, employeeId: string) => `${mid}:${employeeId}`;

export async function listOnboarding(mid: string): Promise<Onboarding[]> {
  return (await listAll<Onboarding>(ONBOARDING, { merchantId: mid })).map((d) => d.data).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
export async function onboardingOf(mid: string, employeeId: string): Promise<Onboarding | null> {
  const d = await getStore().get<Onboarding>(ONBOARDING, id(mid, employeeId));
  return d && d.merchantId === mid ? d.data : null;
}
const put = (mid: string, o: Onboarding) => getStore().put(ONBOARDING, id(mid, o.employeeId), mid, o, o.startedAt);

export function progress(o: Onboarding): { done: number; total: number } {
  const keys = [...Object.keys(STEPS).map((k) => !!o.steps[k]), ...Object.keys(DOCS).map((k) => o.docs[k] === 'received'), ...Object.keys(SAFETY).map((k) => !!o.safety[k])];
  return { done: keys.filter(Boolean).length, total: keys.length };
}

// Two ticks of the same list close together must both stay.
let writing: Promise<unknown> = Promise.resolve();
const oneAtATime = <T>(work: () => Promise<T>): Promise<T> => { const next = writing.then(work, work); writing = next.catch(() => undefined); return next; };

export async function startOnboarding(mid: string, employeeId: unknown): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const who = String(employeeId ?? '');
  if (!who) return no('Choose an employee.');
  const roster = await employees(mid);
  if (!roster.ok) return no(roster.error);
  if (!roster.list.some((e) => e.id === who)) return no('Employee is not active in Clover.');
  return oneAtATime(async () => {
    if (await onboardingOf(mid, who)) return no('This person’s onboarding is already open.');
    await put(mid, { employeeId: who, startedAt: new Date().toISOString(), steps: {}, docs: {}, safety: {} });
    // VIP: a line in the send queue. No channel is connected, so nothing leaves the app.
    if (merchantTier(await getMerchant(mid)) === 'vip') await queue(mid, `onboarding:${who}`, { kind: 'onboarding', employeeId: who, date: localDate() });
    return { ok: true };
  });
}

/** A manager ticks a step, or sets where a document stands ('' = not asked). */
export function managerMark(mid: string, employeeId: string, kind: string, key: string, value: string): Promise<Result> {
  return oneAtATime(async () => {
    if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
    const o = await onboardingOf(mid, employeeId);
    if (!o) return no('Not found');
    if (kind === 'step' && key in STEPS) { if (value === '1') o.steps[key] = new Date().toISOString(); else delete o.steps[key]; }
    else if (kind === 'doc' && key in DOCS && (value === '' || value === 'asked' || value === 'received')) { if (value) o.docs[key] = value; else delete o.docs[key]; }
    else return no('Not found');
    await put(mid, o);
    return { ok: true };
  });
}

/** Only the person themself says they were shown a safety point. */
export function confirmSafety(mid: string, me: string, key: string): Promise<Result> {
  return oneAtATime(async () => {
    if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
    const o = await onboardingOf(mid, me);
    if (!o || !(key in SAFETY)) return no('Not found');
    o.safety[key] = o.safety[key] ?? new Date().toISOString();
    await put(mid, o);
    return { ok: true };
  });
}

export function handIn(mid: string, me: string, key: string): Promise<Result> {
  return oneAtATime(async () => {
    if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
    const o = await onboardingOf(mid, me);
    if (!o || !o.docs[key]) return no('Not found');
    if (o.docs[key] === 'asked') { o.docs[key] = 'handed'; await put(mid, o); }
    return { ok: true };
  });
}

export async function closeOnboarding(mid: string, employeeId: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid) || !(await onboardingOf(mid, employeeId))) return false;
  await getStore().remove(ONBOARDING, id(mid, employeeId));
  return true;
}
