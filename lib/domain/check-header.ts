/** The values of a « check before sending », carried in a header: texts only, or null. */
export function readCheck(req: Request): Record<string, string> | null {
  try {
    const v = JSON.parse(decodeURIComponent(req.headers.get('x-check') ?? ''));
    return v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string' || typeof x === 'number') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)])) : null;
  } catch { return null; }
}
