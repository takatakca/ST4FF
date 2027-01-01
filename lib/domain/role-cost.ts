// The week's labour by Clover role, as a share of the week's collected sales: same rows and same sales as « % des ventes ».
export interface RoleCost { role: string; hours: number; costCents: number | null; partial: boolean; share: number | null }

export function byRole(rows: Array<{ role: string | null; hours: number; costCents: number | null }>, salesCents: number | null): RoleCost[] {
  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.role ?? '', [...(groups.get(r.role ?? '') ?? []), r]);
  return [...groups].map(([role, mine]) => {
    const priced = mine.filter((r) => r.costCents !== null);
    // Nobody of the role has a wage: the cost is unknown, not zero.
    const costCents = priced.length ? priced.reduce((t, r) => t + r.costCents!, 0) : null;
    return { role, hours: Math.round(mine.reduce((t, r) => t + r.hours, 0) * 100) / 100, costCents, partial: costCents !== null && mine.some((r) => r.costCents === null && r.hours > 0), share: costCents !== null && salesCents ? Math.round((costCents / salesCents) * 1000) / 10 : null };
  }).sort((a, b) => b.hours - a.hours);
}
