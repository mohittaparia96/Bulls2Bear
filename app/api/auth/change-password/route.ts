import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hashPassword, verifyPassword } from '@/lib/auth';
import { badOrigin, json, rateLimited } from '@/lib/security';
import { isStaff } from '@/lib/roles';
import { audit } from '@/lib/audit';

const schema = z.object({
  current: z.string().min(1).max(128),
  next: z.string().min(10, 'New password must be at least 10 characters').max(128)
    .regex(/[A-Za-z]/, 'New password needs a letter').regex(/[0-9]/, 'New password needs a number'),
});

/** Change own password. Required on first login for team accounts. Signs out every other device. */
export async function POST(req: NextRequest) {
  const blocked = badOrigin(req) || (await rateLimited(req, 'change-password', 6));
  if (blocked) return blocked;
  const me = await getCurrentUser();
  if (!me) return json({ error: 'Please log in.' }, 401);
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Invalid password' }, 400);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(p.data.current, user.passwordHash))) return json({ error: 'Your current password is incorrect.' }, 400);
  if (p.data.current === p.data.next) return json({ error: 'Choose a password different from the current one.' }, 400);
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(p.data.next), mustChangePassword: false } });
  await prisma.session.deleteMany({ where: { userId: me.id, id: { not: me.sessionId } } });
  if (isStaff(me.role)) await audit(me, 'auth.password');
  return json({ message: 'Password changed.' });
}
