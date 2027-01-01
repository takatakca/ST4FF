import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { localDate } from '@/lib/core/time';
import { markSeen, recordAlerts, saveWatch } from '@/lib/domain/journal';
import { weekOf, weekReport } from '@/lib/domain/staff';

export const dynamic = 'force-dynamic';

// VIP: this week's alerts (late, shift left open, break to check), computed live from Clover shifts.
export const GET = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.view' });
  if (!isCtx(c)) return c;
  const w = weekOf(localDate());
  const r = await weekReport(c.merchantId, w.from, w.to);
  return r.ok ? ok({ ...w, alerts: r.alerts }) : fail(say(langOf(req), r.error), 502);
});

// POST → check now and write to the alert log; POST ?seen=<id> → mark one line as seen.
export const POST = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.view' });
  if (!isCtx(c)) return c;
  const stale = staleScreen(req, req.headers.get('x-screen'), c.merchantId);
  if (stale) return stale;
  const seen = new URL(req.url).searchParams.get('seen');
  if (seen) return (await markSeen(c.merchantId, seen)) ? ok() : fail(say(langOf(req), 'Not found'), 404);
  const w = weekOf(localDate());
  const r = await weekReport(c.merchantId, w.from, w.to);
  return r.ok ? ok({ added: await recordAlerts(c.merchantId, r.alerts) }) : fail(say(langOf(req), r.error), 502);
});

// PUT { open?, late?, break?, employee? } ('1' or '0') → which alerts are logged.
export const PUT = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.wages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  return staleScreen(req, b.forMerchant, c.merchantId) ?? ok({ watch: await saveWatch(c.merchantId, b) });
});
