import { describe, expect, it } from 'vitest';
import { POST } from '../app/api/staff/templates/route';
import { connect, fakeClover, MID } from './helpers';
import { sessionCookieName, signSession } from '../lib/core/session';

describe('applying without choosing a template', () => {
  it('asks for a template, not for a name', async () => {
    fakeClover(); await connect();
    const req = new Request('https://app.example.ca/api/staff/templates', { method: 'POST', headers: { 'content-type': 'application/json', cookie: `${sessionCookieName()}=${signSession({ merchantId: MID, employeeId: 'EMPLOYEE0001', role: 'owner', name: 'Ana' })}; lang=en` }, body: JSON.stringify({ act: 'apply', week: 0 }) });
    const r = await POST(req);
    expect([r.status, ((await r.json()) as { error?: string }).error]).toEqual([400, 'Choose a template.']);
  });
});
