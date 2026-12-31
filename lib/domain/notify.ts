// VIP, off by default — tell the TAKATAK suite (Food Hub) that new alerts exist. Counts only: no employee name or ID
// leaves the app. Each alert is counted once. Run by the scheduled task (/api/cron).
import { getMerchant, listMerchants, merchantTier } from '../clover/oauth';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { emitSuite, suiteConfig } from '../suite';
import { recordAlerts } from './journal';
import { getRules } from './rules';
import { weekOf, weekReport, type Alert } from './staff';

export const alertKey = (mid: string, a: Alert) => `m:${mid}:st4ff:alert:${a.kind}:${a.employeeId}:${a.date}`;

/** The alerts not counted before, as counts by kind; they are marked as counted. */
export async function claimNew(mid: string, alerts: Alert[]): Promise<{ open: number; late: number; break: number; total: number }> {
  const counts = { open: 0, late: 0, break: 0, total: 0 };
  for (const a of alerts) {
    if (!(await getStore().claim(alertKey(mid, a), Date.now()))) continue;
    counts[a.kind]++; counts.total++;
  }
  return counts;
}

/** Scheduled task: write this week's alerts of every VIP merchant to the alert log. */
export async function recordAll(): Promise<{ added: number }> {
  let added = 0;
  const week = weekOf(localDate());
  for (const { merchantId } of await listMerchants()) {
    if (merchantTier(await getMerchant(merchantId)) !== 'vip') continue;
    const r = await weekReport(merchantId, week.from, week.to);
    if (r.ok) added += await recordAlerts(merchantId, r.alerts);
  }
  return { added };
}

export async function notifyAlerts(): Promise<{ merchants: number }> {
  if (!suiteConfig()) return { merchants: 0 };
  let merchants = 0;
  const week = weekOf(localDate());
  for (const { merchantId } of await listMerchants()) {
    if (merchantTier(await getMerchant(merchantId)) !== 'vip' || (await getRules(merchantId)).notify !== 1) continue;
    const r = await weekReport(merchantId, week.from, week.to);
    if (!r.ok) continue; // Clover did not answer: try again at the next run
    const counts = await claimNew(merchantId, r.alerts);
    if (!counts.total) continue;
    // emitSuite keeps the event and retries when Food Hub does not answer.
    await emitSuite('alerts', { cloverMerchantId: merchantId, week: week.from, ...counts });
    merchants++;
  }
  return { merchants };
}
