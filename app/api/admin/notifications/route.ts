import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';

/** Mark own notifications as read. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'videos.view');
  if (g.res) return g.res;
  const p = z.object({ ids: z.array(z.string()).max(100) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: 'Invalid request.' }, 400);
  await prisma.notification.updateMany({ where: { id: { in: p.data.ids }, userId: g.user.id }, data: { readAt: new Date() } });
  return json({ ok: true });
}
