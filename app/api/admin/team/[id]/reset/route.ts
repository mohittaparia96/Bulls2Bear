import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { hashPassword } from '@/lib/auth';
import { isStaff } from '@/lib/roles';
import { tempPassword } from '@/lib/tempPassword';

type Ctx = { params: Promise<{ id: string }> };

/** Super admin: issue a new one-time password (shown once). The member must change it at next login. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  const { id } = await params;
  const member = await prisma.user.findUnique({ where: { id } });
  if (!member || !isStaff(member.role)) return json({ error: 'Team member not found.' }, 404);
  const password = tempPassword();
  await prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(password), mustChangePassword: true } });
  await prisma.session.deleteMany({ where: { userId: id } });
  await audit(g.user, 'team.reset', member.email);
  return json({ ok: true, password });
}
