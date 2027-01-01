// What the server will refuse, said while it is typed. Each check mirrors the server's own; the server still decides.
export type Check =
  | { kind: 'number'; min: number; max: number; int?: boolean; oneDecimal?: boolean }
  | { kind: 'time' }
  /** A date no older than `days` before today. */
  | { kind: 'since'; days: number }
  /** A date not before another field's, spanning at most `maxDays`. */
  | { kind: 'notBefore'; other: string; maxDays?: number }
  /** An end time: not the same as the start, and `maxHours` after it at most. */
  | { kind: 'shiftEnd'; start: string; maxHours: number }
  /** A field that goes with another one: both or neither. */
  | { kind: 'with'; other: string }
  /** A break (this field is its length) that starts at `from` and ends before the shift does. */
  | { kind: 'inside'; start: string; end: string; from: string }
  | { kind: 'https'; host?: string };

export type Problem =
  | { code: 'number' } | { code: 'range'; min: number; max: number; int: boolean; oneDecimal: boolean } | { code: 'time' }
  | { code: 'tooOld'; days: number } | { code: 'before' } | { code: 'tooLong'; days: number } | { code: 'same' } | { code: 'hours'; max: number }
  | { code: 'pair' } | { code: 'outside' } | { code: 'https'; host?: string };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const noon = (date: string) => Date.parse(`${date}T12:00:00Z`);

export function problem(check: Check, values: Record<string, string>, name: string, today: string): Problem | null {
  const value = (values[name] ?? '').trim();
  if (check.kind === 'with') return !value && (values[check.other] ?? '').trim() ? { code: 'pair' } : null;
  if (!value) return null;
  switch (check.kind) {
    case 'number': {
      const n = Number(value.replace(',', '.'));
      if (!Number.isFinite(n)) return { code: 'number' };
      const shaped = check.int ? /^\d+$/.test(value) : check.oneDecimal ? /^\d+([.,]\d)?$/.test(value) : true;
      return shaped && n >= check.min && n <= check.max ? null : { code: 'range', min: check.min, max: check.max, int: !!check.int, oneDecimal: !!check.oneDecimal };
    }
    case 'time': return TIME.test(value) ? null : { code: 'time' };
    case 'since': return noon(today) - noon(value) > check.days * 86400_000 ? { code: 'tooOld', days: check.days } : null;
    case 'notBefore': {
      const from = values[check.other];
      if (!from) return null;
      const span = (noon(value) - noon(from)) / 86400_000;
      return span < 0 ? { code: 'before' } : check.maxDays && span >= check.maxDays ? { code: 'tooLong', days: check.maxDays } : null;
    }
    case 'shiftEnd': {
      const start = (values[check.start] ?? '').trim();
      if (!TIME.test(value)) return { code: 'time' };
      if (!TIME.test(start)) return null;
      if (start === value) return { code: 'same' };
      return (minutes(value) - minutes(start) + 1440) % 1440 > check.maxHours * 60 ? { code: 'hours', max: check.maxHours } : null;
    }
    case 'inside': {
      const [start, end, from] = [check.start, check.end, check.from].map((k) => (values[k] ?? '').trim());
      if (![start, end, from].every((t) => TIME.test(t)) || !/^\d{1,3}$/.test(value)) return null;
      const length = (minutes(end) - minutes(start) + 1440) % 1440;
      return ((minutes(from) - minutes(start) + 1440) % 1440) + Number(value) > length ? { code: 'outside' } : null;
    }
    case 'https': {
      try {
        const u = new URL(value);
        const ours = !check.host || (!u.username && !u.password && (u.hostname === check.host || u.hostname.endsWith(`.${check.host}`)));
        return u.protocol === 'https:' && ours ? null : { code: 'https', host: check.host };
      } catch { return { code: 'https', host: check.host }; }
    }
  }
}
