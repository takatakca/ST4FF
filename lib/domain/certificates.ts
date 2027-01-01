// Deadlines of an employee's trainings and permits. The kind is chosen from a fixed list, so that no free text about a
// person is kept; only the kind and the date. Shown on screen 60 days ahead. Nothing is sent.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { employees } from './staff';

export const CERTIFICATES = 'certificates';
export const KINDS = {
  hygiene: ['Hygiène et salubrité des aliments', 'Food hygiene and safety'],
  first_aid: ['Secourisme', 'First aid'],
  liquor: ['Service d’alcool', 'Alcohol service'],
  training: ['Autre formation obligatoire', 'Other required training'],
} as const;
export type Kind = keyof typeof KINDS;
export interface Certificate { employeeId: string; kind: Kind; expires: string }
export const SOON_DAYS = 60;

export async function listCertificates(mid: string): Promise<Certificate[]> {
  return (await listAll<Certificate>(CERTIFICATES, { merchantId: mid })).map((d) => d.data).sort((a, b) => a.expires.localeCompare(b.expires));
}

export function dueness(expires: string, today = localDate()): 'expired' | 'soon' | 'ok' {
  if (expires < today) return 'expired';
  return Date.parse(`${expires}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`) <= SOON_DAYS * 86400_000 ? 'soon' : 'ok';
}

export async function saveCertificate(mid: string, input: { employeeId?: unknown; kind?: unknown; expires?: unknown }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const employeeId = String(input.employeeId ?? ''); const kind = String(input.kind ?? '') as Kind; const expires = String(input.expires ?? '');
  if (!(kind in KINDS)) return { ok: false, error: 'Choose a training or permit.' };
  const d = new Date(`${expires}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== expires) return { ok: false, error: 'Date is not valid.' };
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  if (!roster.list.some((e) => e.id === employeeId)) return { ok: false, error: 'Employee is not active in Clover.' };
  await getStore().put(CERTIFICATES, `${mid}:${employeeId}:${kind}`, mid, { employeeId, kind, expires });
  return { ok: true };
}

export async function removeCertificate(mid: string, employeeId: string, kind: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid)) return false;
  const id = `${mid}:${employeeId}:${kind}`;
  const d = await getStore().get(CERTIFICATES, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().remove(CERTIFICATES, id);
  return true;
}
