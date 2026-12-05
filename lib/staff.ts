import 'server-only';
import type { NextRequest } from 'next/server';
import { getCurrentUser, type CurrentUser } from './auth';
import { badOrigin, json } from './security';
import { can, type Perm } from './roles';
import { flag } from './settings';

type Ok = { user: CurrentUser; res?: undefined };
type Fail = { user?: undefined; res: Response };

/**
 * API guard for the admin area. Checks origin (for writes), login, permission, forced password change,
 * and the "content manager uploads" switch for the content manager.
 */
export async function staffApi(req: NextRequest, perm: Perm): Promise<Ok | Fail> {
  if (req.method !== 'GET') {
    const blocked = badOrigin(req);
    if (blocked) return { res: blocked };
  }
  const user = await getCurrentUser();
  if (!user) return { res: json({ error: 'Please log in again.' }, 401) };
  if (!can(user.role, perm)) return { res: json({ error: 'Your role is not allowed to do this.' }, 403) };
  if (user.mustChangePassword) return { res: json({ error: 'Please set your own password first.' }, 403) };
  if (user.role === 'CONTENT' && perm === 'videos.upload' && !(await flag('uploads.content'))) {
    return { res: json({ error: 'Uploads for content managers are switched off right now.' }, 403) };
  }
  if (user.role === 'CONTENT' && perm === 'newsletter.write' && !(await flag('newsletter.content'))) {
    return { res: json({ error: 'Newsletter writing for content managers is switched off right now.' }, 403) };
  }
  return { user };
}
