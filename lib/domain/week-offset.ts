// Which week a request is about, counted from this one. The screens send a whole number; anything else is refused,
// because reading it as 0 would add shifts to the current week.
export function weekOffset(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  return typeof value === 'string' && /^-?\d{1,2}$/.test(value) ? Number(value) : null;
}
