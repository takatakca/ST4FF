// Writes that read before they write run one at a time per business, so that two people acting at the same moment get
// the same answers as if they had acted one after the other. Within one server process: several processes would need
// the store itself to guarantee it (shared kit).
const tails = new Map<string, Promise<unknown>>();

export function queued<A extends [string, ...unknown[]], R>(what: string, work: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return (...args: A) => {
    const key = `${what}:${args[0]}`;
    const next = (tails.get(key) ?? Promise.resolve()).then(() => work(...args), () => work(...args));
    const tail = next.catch(() => undefined);
    tails.set(key, tail);
    void tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });
    return next;
  };
}
