// Several slow reads at once, never more than `limit` (Clover allows five requests at a time for one merchant).
// Results keep the order of the items. After a failed result no new read is started.
export async function mapLimit<T, R>(items: T[], limit: number, read: (item: T) => Promise<R>, failed: (r: R) => boolean = () => false): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0; let stop = false;
  const worker = async () => {
    while (!stop && next < items.length) {
      const i = next++;
      out[i] = await read(items[i]);
      if (failed(out[i])) stop = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
