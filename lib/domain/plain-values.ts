// What the screens send as text is a text (or a number). Anything else is refused before it is stored.
export function unreadable(body: object, fields: string[]): boolean {
  return fields.some((f) => {
    const v = (body as Record<string, unknown>)[f];
    return v !== undefined && v !== null && typeof v !== 'string' && typeof v !== 'number';
  });
}
