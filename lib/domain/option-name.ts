// In a dropdown a phone cuts the end of a line: the number that tells namesakes apart goes first.
// « Emile Un (#0003) » → « #0003 Emile Un ». Anything else is left as it is.
export function optionName(name: string): string {
  const m = /^(.*?) \((#\w+)\)$/.exec(name);
  return m ? `${m[2]} ${m[1]}` : name;
}

/** The mark alone, to open a line that also carries a date and hours; '' for a name without namesake. */
export const optionMark = (name: string): string => { const m = / \((#\w+)\)$/.exec(name); return m ? `${m[1]} · ` : ''; };
export const withoutMark = (name: string): string => name.replace(/ \(#\w+\)$/, '');
