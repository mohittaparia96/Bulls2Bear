import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { newsletterFields } from '@/lib/adminSchemas';
import { uniqueSlug } from '@/lib/newsletter';

/** Start a newsletter draft. Anyone on the team can write one. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'newsletter.write');
  if (g.res) return g.res;
  const p = newsletterFields.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the newsletter.' }, 400);
  const n = await prisma.newsletter.create({
    data: {
      ...p.data, coverUrl: p.data.coverUrl || null, slug: await uniqueSlug(p.data.title),
      authorId: g.user.id, authorName: g.user.name, authorEmail: g.user.email,
    },
  });
  await audit(g.user, 'newsletter.create', n.title);
  return json({ ok: true, id: n.id }, 201);
}
