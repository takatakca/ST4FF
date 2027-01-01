// What a field keeps of what was typed, said in one place for the server that cuts and the screen that announces it.
/** `tidy`: the server joins runs of spaces before it counts. */
export interface Rule { max: number; how?: 'refused'; tidy?: boolean }

/** null when all of it is kept; otherwise what will be kept, and by how much it is too long. */
export function keptAs(rule: Rule, value: string): { kept: string; over: number } | null {
  const typed = rule.tidy ? value.trim().replace(/\s+/g, ' ') : value.trim();
  const over = typed.length - rule.max;
  return over > 0 ? { kept: typed.slice(0, rule.max).trim(), over } : null;
}

/** The name a joined file is kept under: safe in a header and on any disk, 60 characters before an extension that says
 *  what the content is. Shared with the form, which announces it before anything is sent. */
export function keptFileName(name: unknown, type: string): string {
  const ext = type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg';
  const base = String(name ?? '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'fichier';
  return `${base}.${ext}`;
}
