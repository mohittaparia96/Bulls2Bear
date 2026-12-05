import { NextRequest, NextResponse } from 'next/server';
import { destroySession, getCurrentUser } from '@/lib/auth';
import { isStaff } from '@/lib/roles';
import { audit } from '@/lib/audit';
import { badOrigin } from '@/lib/security';

export async function POST(req: NextRequest) {
  const blocked = badOrigin(req);
  if (blocked) return blocked;
  const u = await getCurrentUser();
  if (u && isStaff(u.role)) await audit(u, 'auth.logout');
  await destroySession();
  return NextResponse.redirect(new URL('/', req.url), 303);
}
