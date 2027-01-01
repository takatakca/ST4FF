import { describe, expect, it, vi } from 'vitest';
import { listJobs, postJob, removeJob, setJobOpen } from '../lib/domain/jobs';
import { handIn, managerMark, onboardingOf, progress, startOnboarding } from '../lib/domain/onboarding';
import * as staff from '../lib/domain/staff';

describe('job postings and handed-in documents', () => {
  it('posts, closes and removes, for its own business only', async () => {
    for (const bad of [{ title: '', hours: 'full', moment: 'day' }, { title: 'Cuisine', hours: 'x', moment: 'day' }, { title: 'Cuisine', hours: 'full', moment: 'day', details: 'x'.repeat(501) }]) expect((await postJob('JOB1', bad)).ok).toBe(false);
    expect((await postJob('JOB1', { title: ' Cuisinier ', hours: 'part', moment: 'evening' })).ok).toBe(true);
    const [j] = await listJobs('JOB1');
    expect(j).toMatchObject({ title: 'Cuisinier', open: true });
    expect(await setJobOpen('OTHER', j.id, false)).toBe(false);
    expect(await setJobOpen('JOB1', j.id, false)).toBe(true);
    expect((await listJobs('JOB1'))[0].open).toBe(false);
    expect(await removeJob('JOB1', j.id)).toBe(true);
  });
  it('lets a person say a document was handed in, without counting it until a manager does', async () => {
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'ANA', name: 'Ana', role: 'Employee', wageCents: null }] });
    await startOnboarding('DOC1', 'ANA');
    expect(await handIn('DOC1', 'ANA', 'tax')).toMatchObject({ ok: false });
    await managerMark('DOC1', 'ANA', 'doc', 'tax', 'asked');
    expect(await handIn('DOC1', 'ANA', 'tax')).toEqual({ ok: true });
    const o = (await onboardingOf('DOC1', 'ANA'))!;
    expect([o.docs.tax, progress(o).done]).toEqual(['handed', 0]);
  });
});
