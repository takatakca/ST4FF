// What a field keeps of what was typed, said in one place for the server that cuts and the screen that announces it.
export interface Rule { max: number; how?: 'refused' }

/** null when all of it is kept; otherwise what will be kept, and by how much it is too long. */
export function keptAs(rule: Rule, value: string): { kept: string; over: number } | null {
  const typed = value.trim();
  const over = typed.length - rule.max;
  return over > 0 ? { kept: typed.slice(0, rule.max).trim(), over } : null;
}
