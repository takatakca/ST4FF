import { describe, expect, it } from 'vitest';
import { signSession, sessionCookieName } from '../lib/core/session';
import { screenStamp, staleScreen } from '../lib/domain/same-business';

const req = (s: { merchantId: string; employeeId: string; role: 'owner' | 'employee' }) =>
  new Request('http://x/', { headers: { cookie: `${sessionCookieName()}=${signSession(s)}` } });

describe('a screen left open', () => {
  const drawn = { merchantId: 'M1', employeeId: 'E1', role: 'owner' as const };
  const stamp = screenStamp({ ...drawn, exp: 0 });
  it('passes for the same business, person and role, and for callers that send nothing', () => {
    expect(staleScreen(req(drawn), stamp, 'M1')).toBeNull();
    expect(staleScreen(req(drawn), undefined, 'M1')).toBeNull();
  });
  it('is refused after another business, person or role', async () => {
    const other = staleScreen(req({ ...drawn, merchantId: 'M2' }), stamp, 'M2')!;
    expect(other.status).toBe(409);
    expect((await other.json()).error).toMatch(/commerce/);
    for (const s of [{ ...drawn, employeeId: 'E2' }, { ...drawn, role: 'employee' as const }]) expect((await staleScreen(req(s), stamp, 'M1')!.json()).error).toMatch(/rôle/);
  });
});
