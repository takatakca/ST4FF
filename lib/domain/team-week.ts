// Premium — the week's planned schedule as shown on a team device: first names, days, hours and "off".
// Never wages, Clover IDs or reasons.
import { localDate } from '../core/time';
import { listLeave } from './leave';
import { employees, listPlanned, weekOf } from './staff';
import { published } from './publish';
import { NO_PLACES, placeName, places } from './places';

export interface TeamDay { date: string; shifts: Array<{ name: string; start: string; end: string; off: boolean; place?: string; note?: string; pause?: { from: string; minutes: number } }>; off: string[] }

/** First name; with the initial of the last name when two people share it; the full name when that still collides. */
export function shortNames(list: Array<{ id: string; name: string }>): Map<string, string> {
  // « (#0002) » tells homonyms apart: kept aside, shown only when the full name is shown.
  const parts = list.map((e) => { const [, name, mark = ''] = e.name.trim().match(/^(.*?)( \(#\w+\))?$/)!; return { id: e.id, words: name.split(/\s+/), mark }; });
  const count = new Map<string, number>();
  for (const p of parts) count.set(p.words[0].toLowerCase(), (count.get(p.words[0].toLowerCase()) ?? 0) + 1);
  const short = parts.map((p) => ({ ...p, name: (count.get(p.words[0].toLowerCase()) ?? 0) > 1 && p.words.length > 1 ? `${p.words[0]} ${p.words[p.words.length - 1][0]}.` : p.words[0] }));
  const again = new Map<string, number>();
  for (const p of short) again.set(p.name.toLowerCase(), (again.get(p.name.toLowerCase()) ?? 0) + 1);
  return new Map(short.map((p) => [p.id, (again.get(p.name.toLowerCase()) ?? 0) > 1 ? `${p.words.join(' ')}${p.mark}` : p.name]));
}

export async function teamWeek(mid: string, offset = 0, withPlaces = false, me = ''): Promise<{ ok: true; from: string; to: string; days: TeamDay[] } | { ok: false; error: string }> {
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  const names = shortNames(roster.list);
  const w = weekOf(localDate(), offset);
  const planned = published(await listPlanned(mid, w.from, w.to));
  const leave = await listLeave(mid);
  const where = withPlaces ? await places(mid) : NO_PLACES;
  const days: TeamDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${w.from}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10);
    // People no longer active in Clover are left out.
    const away = new Set(leave.filter((l) => l.from <= date && date <= l.to && names.has(l.employeeId)).map((l) => l.employeeId));
    const shifts = planned.filter((p) => p.date === date && names.has(p.employeeId)).sort((a, b) => a.start.localeCompare(b.start));
    return {
      date,
      shifts: shifts.map((p) => ({ name: names.get(p.employeeId)!, start: p.start, end: p.end, off: away.has(p.employeeId), ...(placeName(where, p) ? { place: placeName(where, p) } : {}),
        // A shift note is for the person it is written to: never on the team device, never to a colleague.
        ...(me && p.employeeId === me && p.note ? { note: p.note } : {}),
        ...(me && p.employeeId === me && p.pause ? { pause: p.pause } : {}) })),
      off: [...away].filter((id) => !shifts.some((p) => p.employeeId === id)).map((id) => names.get(id)!).sort(),
    };
  });
  return { ok: true, ...w, days };
}
