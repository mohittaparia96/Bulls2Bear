import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { hashPassword } from '@/lib/auth';
import { tempPassword } from '@/lib/tempPassword';

/** Super admin: add a team member. Returns a one-time password to hand over (shown once, never stored). */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  const p = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(['SUPER_ADMIN', 'ADMIN', 'CONTENT']),
  }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the details.' }, 400);
  if (await prisma.user.findUnique({ where: { email: p.data.email } })) return json({ error: 'An account with this email already exists.' }, 409);
  const password = tempPassword();
  await prisma.user.create({ data: { ...p.data, passwordHash: await hashPassword(password), mustChangePassword: true } });
  await audit(g.user, 'team.update', p.data.email, { created: true, role: p.data.role });
  return json({ ok: true, password }, 201);
}
