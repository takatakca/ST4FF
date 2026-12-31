// Every document of a query, read page by page: the store returns at most 10 000 at a time, and a total or a file
// built from a single page would be short without saying so.
import { getStore, type Doc, type DocQuery } from '../core/store';

export const PAGE = 10_000;

export async function listAll<T>(collection: string, q: Omit<DocQuery, 'limit'>): Promise<Array<Doc<T>>> {
  const seen = new Map<string, Doc<T>>();
  let until = q.until;
  for (;;) {
    const page = await getStore().list<T>(collection, { ...q, until, limit: PAGE });
    const before = seen.size;
    for (const d of page) seen.set(d.id, d);
    if (page.length < PAGE || seen.size === before) break;
    // `until` is exclusive: keep the last instant in the next page, the map drops the repeats.
    until = new Date(Date.parse(page[page.length - 1].at) + 1).toISOString();
  }
  return [...seen.values()];
}
