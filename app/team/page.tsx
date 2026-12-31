import type { Metadata } from 'next';
import { TeamBoard } from '@/components/TeamBoard';
import { pageContext } from '@/lib/core/page';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'ST4FF — Équipe / Team', robots: { index: false, follow: false } };

export default async function TeamPage() {
  return <TeamBoard lang={(await pageContext()).lang} />;
}
