// A date accepted but probably mistyped (0202, 9999): said at once, never refused.
import { localDate } from '../core/time';

export type Odd = 'past' | 'far' | null;

export function oddDate(date: string, now = Date.now()): Odd {
  if (date < localDate(now - 31 * 86400_000)) return 'past';
  return date > localDate(now + 365 * 86400_000) ? 'far' : null;
}
