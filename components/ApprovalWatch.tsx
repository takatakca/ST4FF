'use client';

// Refreshes the time clock when an early-arrival request or its answer changes, so that nobody waits in front of a
// screen that no longer says the truth. A failed request changes nothing.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function ApprovalWatch({ stamp }: { stamp: string }) {
  const router = useRouter();
  useEffect(() => {
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      const res = await fetch('/api/staff/clock/approval', { cache: 'no-store' }).catch(() => null);
      const j = res?.ok ? await res.json().catch(() => null) : null;
      if (j && typeof j.stamp === 'string' && j.stamp !== stamp) router.refresh();
    };
    const id = setInterval(ask, 15_000);
    document.addEventListener('visibilitychange', ask);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', ask); };
  }, [stamp, router]);
  return null;
}
