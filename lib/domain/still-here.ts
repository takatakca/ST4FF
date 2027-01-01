// A person removed from Clover may still have a session open. They take nothing new in their own name (arrive, ask,
// take a shift). Closing what is open stays possible, and an unreadable list blocks nobody: absence must be proven.
import { employees } from './staff';

export async function gone(mid: string, me: string): Promise<'Employee is not active in Clover.' | null> {
  const roster = await employees(mid);
  return roster.ok && !roster.list.some((e) => e.id === me) ? 'Employee is not active in Clover.' : null;
}
