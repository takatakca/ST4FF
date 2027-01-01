// Clover accepts about 16 requests a second for a merchant. Reads started here are spaced to stay under it (about 12,
// leaving room for the other calls of the page); two screens of the same merchant share the same queue.
export const GAP_MS = 80;
const next = new Map<string, number>();

export async function pace(merchantId: string, now = Date.now()): Promise<number> {
  const slot = Math.max(now, next.get(merchantId) ?? 0);
  next.set(merchantId, slot + GAP_MS);
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
  return slot;
}
