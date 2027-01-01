// Premium — openings posted to the team. The posting only: ST4FF takes no application, keeps no candidate and sends nothing.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { listAll } from './all';

export const JOBS = 'jobs';
export const MAX_JOBS = 20;
export const HOURS = { full: ['Temps plein', 'Full time'], part: ['Temps partiel', 'Part time'] } as const;
export const MOMENTS = { day: ['De jour', 'Days'], evening: ['De soir', 'Evenings'], weekend: ['Fin de semaine', 'Weekends'], varied: ['Variable', 'Varied'] } as const;
export interface Job { id: string; title: string; hours: keyof typeof HOURS; moment: keyof typeof MOMENTS; details: string; open: boolean; at: string }

export async function listJobs(mid: string): Promise<Job[]> {
  return (await listAll<Job>(JOBS, { merchantId: mid })).map((d) => d.data).sort((a, b) => Number(b.open) - Number(a.open) || b.at.localeCompare(a.at));
}
const put = (mid: string, j: Job) => getStore().put(JOBS, j.id, mid, j, j.at);
async function find(mid: string, id: string) {
  const d = await getStore().get<Job>(JOBS, id);
  return d && d.merchantId === mid ? d.data : null;
}

export async function postJob(mid: string, input: { title?: unknown; hours?: unknown; moment?: unknown; details?: unknown }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const title = String(input.title ?? '').trim().replace(/\s+/g, ' ');
  const details = String(input.details ?? '').trim();
  const hours = String(input.hours ?? '') as Job['hours']; const moment = String(input.moment ?? '') as Job['moment'];
  if (!title || title.length > 60) return { ok: false, error: 'Position: 1 to 60 characters.' };
  if (!(hours in HOURS) || !(moment in MOMENTS)) return { ok: false, error: 'Choose the hours of the position.' };
  if (details.length > 500) return { ok: false, error: 'Details: 500 characters at most.' };
  if ((await listJobs(mid)).length >= MAX_JOBS) return { ok: false, error: 'There are already 20 postings: remove one first.' };
  await put(mid, { id: crypto.randomUUID(), title, hours, moment, details, open: true, at: new Date().toISOString() });
  return { ok: true };
}

export async function setJobOpen(mid: string, id: string, open: boolean): Promise<boolean> {
  const j = await find(mid, id);
  if (!j || readOnlyMerchants().has(mid)) return false;
  await put(mid, { ...j, open });
  return true;
}

export async function removeJob(mid: string, id: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid) || !(await find(mid, id))) return false;
  await getStore().remove(JOBS, id);
  return true;
}
