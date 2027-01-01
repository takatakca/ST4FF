import { ok } from '@/lib/core/http';
import { sessionFromRequest } from '@/lib/core/session';
import { screenStamp } from '@/lib/domain/same-business';

export const dynamic = 'force-dynamic';

// GET with header x-screen → is the browser still on what that screen was drawn for? Says yes or no, nothing else.
export async function GET(req: Request) {
  return ok({ same: req.headers.get('x-screen') === screenStamp(sessionFromRequest(req)) });
}
