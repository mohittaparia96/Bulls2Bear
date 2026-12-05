import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { isStaff } from '@/lib/roles';

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'CONTENT']).optional(),
  disabled: z.boolean().optional(),
});

/** Super admin: change a team member's login email, name, role, or switch the account off/on. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the details.' }, 400);
  const d = p.data;
  const member = await prisma.user.findUnique({ where: { id } });
  if (!member || !isStaff(member.role)) return json({ error: 'Team member not found.' }, 404);
  if (id === g.user.id && (d.disabled || (d.role && d.role !== 'SUPER_ADMIN'))) return json({ error: "You can't switch off or demote your own account." }, 400);
  if (member.role === 'SUPER_ADMIN' && (d.disabled || (d.role && d.role !== 'SUPER_ADMIN'))) {
    const supers = await prisma.user.count({ where: { role: 'SUPER_ADMIN', disabled: false } });
    if (supers <= 1) return json({ error: 'There must always be at least one active super admin.' }, 400);
  }
  if (d.email && d.email !== member.email && (await prisma.user.findUnique({ where: { email: d.email } }))) {
    return json({ error: 'Another account already uses that email.' }, 409);
  }
  await prisma.user.update({ where: { id }, data: d });
  if (d.disabled || (d.email && d.email !== member.email) || (d.role && d.role !== member.role)) {
    await prisma.session.deleteMany({ where: { userId: id } }); // sign them out everywhere
  }
  const changes: Record<string, unknown> = {};
  if (d.email && d.email !== member.email) changes.email = { from: member.email, to: d.email };
  if (d.name && d.name !== member.name) changes.name = { from: member.name, to: d.name };
  if (d.role && d.role !== member.role) changes.role = { from: member.role, to: d.role };
  const action = d.disabled === true ? 'team.disable' : d.disabled === false && member.disabled ? 'team.enable' : 'team.update';
  await audit(g.user, action, d.email ?? member.email, changes);
  return json({ ok: true });
}
