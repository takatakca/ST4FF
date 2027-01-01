// In a closed dropdown a phone cuts the end of a line: what tells two people apart goes first.
// Namesakes already carry a number (« Emile Un (#0003) »). Two different names that begin alike get a short tag:
// their initials, or the first initial and three letters of the last word (« MCG », « M.Rou »).
const marked = (name: string) => /^(.*?) \((#\w+)\)$/.exec(name);
const words = (name: string) => name.split(/[\s-]+/).filter(Boolean);
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const TAGS = [(n: string) => words(n).map((w) => w[0].toUpperCase()).join(''), (n: string) => { const w = words(n); return `${w[0][0].toUpperCase()}.${w[w.length - 1].slice(0, 3)}`; }];

/** The tags of the names that share their first `shared` characters with another name of the list. */
function tags(all: Iterable<string>, shared: number): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const name of new Set([...all].filter((n) => !marked(n) && words(n).length))) {
    const key = plain(name).slice(0, shared);
    groups.set(key, [...(groups.get(key) ?? []), name]);
  }
  const out = new Map<string, string>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    // Each name takes the shortest tag nobody else in the group has; failing that, a number in the order of the names.
    [...group].sort().forEach((n, i) => {
      const make = TAGS.find((f) => group.every((other) => other === n || plain(f(other)) !== plain(f(n))));
      out.set(n, make ? make(n) : `${i + 1}`);
    });
  }
  return out;
}

// A line with a date and hours leaves room for some four letters of a name at 320 px; a name alone, for some twenty.
const ON_DATED_LINE = 4;
const NAME_ALONE = 20;

export function optionNames(list: Iterable<string>) {
  const all = [...list];
  const dated = tags(all, ON_DATED_LINE);
  const alone = tags(all, NAME_ALONE);
  return {
    /** A choice that is only a name. */
    name(name: string): string {
      const m = marked(name);
      if (m) return `${m[2]} ${m[1]}`;
      const tag = alone.get(name);
      return tag ? `${tag} ${name}` : name;
    },
    /** A choice that also carries a date or hours: the mark opens the line, the name closes it. */
    line(name: string, rest: string): string {
      const m = marked(name);
      const tag = m ? m[2] : dated.get(name);
      return `${tag ? `${tag} · ` : ''}${rest} · ${m ? m[1] : name}`;
    },
  };
}
