import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { can } from '@/lib/roles';
import { newsletterFields } from '@/lib/adminSchemas';
import { canEdit, uniqueSlug } from '@/lib/newsletter';
import { refreshPublic } from '@/lib/refresh';

type Ctx = { params: Promise<{ id: string }> };

/** Edit a newsletter. Writers edit their own until it is approved; admins can also correct published ones. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'newsletter.write');
  if (g.res) return g.res;
  const { id } = await params;
  const n = await prisma.newsletter.findUnique({ where: { id } });
  if (!n) return json({ error: 'Newsletter not found.' }, 404);
  const approver = can(g.user.role, 'newsletter.approve');
  if (!canEdit(n, g.user, approver)) {
    return json({ error: n.status === 'PUBLISHED' ? 'This newsletter is already published. Ask an admin to make corrections.' : 'Only the writer or an admin can edit this newsletter.' }, 403);
  }
  const p = newsletterFields.partial().safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the newsletter.' }, 400);
  const d = p.data;
  // Keep the web address stable once people may have it; drafts follow their title.
  const slug = d.title && !n.publishedAt && d.title !== n.title ? await uniqueSlug(d.title, n.id) : undefined;
  await prisma.newsletter.update({ where: { id }, data: { ...d, ...(d.coverUrl !== undefined && { coverUrl: d.coverUrl || null }), ...(slug && { slug }) } });
  await audit(g.user, 'newsletter.update', d.title ?? n.title, { status: n.status });
  refreshPublic();
  return json({ ok: true });
}

/** Delete a newsletter. Admins can delete any; writers can delete their own unpublished drafts. */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'newsletter.write');
  if (g.res) return g.res;
  const { id } = await params;
  const n = await prisma.newsletter.findUnique({ where: { id } });
  if (!n) return json({ error: 'Newsletter not found.' }, 404);
  const approver = can(g.user.role, 'newsletter.approve');
  if (!approver && !(n.authorId === g.user.id && ['DRAFT', 'REJECTED'].includes(n.status))) {
    return json({ error: 'You can only delete your own drafts. Ask an admin for anything else.' }, 403);
  }
  await prisma.newsletter.delete({ where: { id } });
  await audit(g.user, 'newsletter.delete', n.title, { status: n.status, emailsSent: n.emailSent });
  refreshPublic();
  return json({ ok: true });
}
