// Searching a list on the screen: no accents, no capitals, every word must be found. Reads the page's query string.
export type Query = Record<string, string | string[] | undefined> | undefined;

export const param = (query: Query, name: string) => String([query?.[name] ?? ''].flat()[0]).trim().slice(0, 60);

export const fold = (s: unknown) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matches(q: string, ...fields: unknown[]): boolean {
  const text = fold(fields.filter(Boolean).join(' '));
  return fold(q).split(/\s+/).every((word) => text.includes(word));
}
