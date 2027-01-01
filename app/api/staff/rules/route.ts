import { spoken } from '@/lib/domain/spoken';
import { staleScreen } from '@/lib/domain/same-business';
import { langOf, say } from '@/lib/domain/errors';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { saveRules } from '@/lib/domain/rules';

export const dynamic = 'force-dynamic';

// VIP: { weekHours?, multiplier?, breakAfterHours?, lateGraceMinutes? } — overtime and alert rules.
export const PUT = spoken(async (req: Request) => {
  const c = await requireMerchant(req, 'vip', { action: 'staff.wages' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail(say(langOf(req), 'JSON body required'));
  const other = staleScreen(req, b.forMerchant, c.merchantId);
  if (other) return other;
  const r = await saveRules(c.merchantId, b);
  if (!r.ok) return fail(say(langOf(req), r.error));
  // What is now stored, in words: a value read differently than typed is seen at once.
  const lang = langOf(req); const n = (v: number) => v.toLocaleString(lang === 'en' ? 'en-CA' : 'fr-CA'); const k = r.rules;
  const said = lang === 'en'
    ? `Rules saved: week ${n(k.weekHours)} h, overtime × ${n(k.multiplier)}, break after ${n(k.breakAfterHours)} h, late grace ${n(k.lateGraceMinutes)} min.`
    : `Règles enregistrées : semaine ${n(k.weekHours)} h, heures sup. × ${n(k.multiplier)}, pause après ${n(k.breakAfterHours)} h, tolérance ${n(k.lateGraceMinutes)} min.`;
  return ok({ rules: r.rules, said });
});
