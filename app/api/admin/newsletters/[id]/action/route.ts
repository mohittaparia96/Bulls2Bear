import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { can } from '@/lib/roles';
import { notifyAdmins } from '@/lib/notify';
import { sendMail, mailConfigured } from '@/lib/mail';
import { queueNewsletter, sendNewsletterBatch, newsletterEmail } from '@/lib/newsletter';
import { refreshPublic } from '@/lib/refresh';

type Ctx = { params: Promise<{ id: string }> };

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('submit') }),
  z.object({ action: z.literal('approve'), email: z.boolean().default(true) }),
  z.object({ action: z.literal('reject'), note: z.string().trim().min(3, 'Tell the writer what to change.').max(1000) }),
  z.object({ action: z.literal('unpublish') }),
  z.object({ action: z.literal('republish') }),
  z.object({ action: z.literal('email') }),
  z.object({ action: z.literal('retry') }),
  z.object({ action: z.literal('test') }),
]);

const APPROVER_ONLY = new Set(['approve', 'reject', 'unpublish', 'republish', 'email', 'retry']);

async function tellAuthor(authorId: string | null, level: 'info' | 'warning', title: string, body: string) {
  if (!authorId) return;
  await prisma.notification.create({ data: { userId: authorId, level, title, body } }).catch(() => null);
}

/** Workflow: submit for approval → approve (publish + email) or send back with a note. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'newsletter.write');
  if (g.res) return g.res;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Unknown action.' }, 400);
  const a = p.data;
  const approver = can(g.user.role, 'newsletter.approve');
  if (APPROVER_ONLY.has(a.action) && !approver) return json({ error: 'Only admins can do this.' }, 403);
  const n = await prisma.newsletter.findUnique({ where: { id } });
  if (!n) return json({ error: 'Newsletter not found.' }, 404);
  const now = new Date();

  switch (a.action) {
    case 'submit': {
      if (!['DRAFT', 'REJECTED'].includes(n.status)) return json({ error: 'Only drafts can be sent for approval.' }, 409);
      if (!approver && n.authorId !== g.user.id) return json({ error: 'Only the writer can send this for approval.' }, 403);
      await prisma.newsletter.update({ where: { id }, data: { status: 'PENDING', submittedAt: now, reviewNote: null } });
      await audit(g.user, 'newsletter.submit', n.title);
      refreshPublic();
      await notifyAdmins('info', 'Newsletter waiting for approval', `${g.user.name} sent "${n.title}" for approval. Open Admin → Newsletters to review it.`).catch(() => null);
      return json({ ok: true, message: 'Sent to the admins for approval.' });
    }
    case 'approve': {
      if (n.status !== 'PENDING') return json({ error: 'Only newsletters waiting for approval can be approved.' }, 409);
      if (n.authorId === g.user.id && g.user.role !== 'SUPER_ADMIN') return json({ error: 'Another admin needs to approve your own newsletter.' }, 403);
      await prisma.newsletter.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: now, reviewedByEmail: g.user.email, reviewedAt: now, reviewNote: null } });
      let queued = 0;
      if (a.email) queued = await queueNewsletter(id);
      await audit(g.user, 'newsletter.approve', n.title, { emailSubscribers: a.email, recipients: queued });
      refreshPublic();
      await tellAuthor(n.authorId, 'info', 'Newsletter approved', `"${n.title}" was approved by ${g.user.name} and is now on the website${a.email ? `, emailing ${queued} subscribers` : ''}.`);
      const batch = a.email && queued ? await sendNewsletterBatch({ timeBudgetMs: 5000 }) : null;
      return json({ ok: true, queued, batch, message: `Published on the website${a.email ? `. ${queued} subscriber email${queued === 1 ? '' : 's'} queued.` : '.'}` });
    }
    case 'reject': {
      if (n.status !== 'PENDING') return json({ error: 'Only newsletters waiting for approval can be sent back.' }, 409);
      await prisma.newsletter.update({ where: { id }, data: { status: 'REJECTED', reviewedByEmail: g.user.email, reviewedAt: now, reviewNote: a.note } });
      await audit(g.user, 'newsletter.reject', n.title, { note: a.note });
      refreshPublic();
      await tellAuthor(n.authorId, 'warning', 'Newsletter needs changes', `${g.user.name} sent back "${n.title}": ${a.note}`);
      return json({ ok: true, message: 'Sent back to the writer with your note.' });
    }
    case 'unpublish': {
      if (n.status !== 'PUBLISHED') return json({ error: 'This newsletter is not on the site.' }, 409);
      await prisma.newsletter.update({ where: { id }, data: { status: 'UNPUBLISHED', ...(n.emailState === 'sending' && { emailState: 'paused' }) } });
      await audit(g.user, 'newsletter.unpublish', n.title);
      refreshPublic();
      return json({ ok: true, message: 'Taken off the website. Emails not yet sent are paused.' });
    }
    case 'republish': {
      if (n.status !== 'UNPUBLISHED') return json({ error: 'This newsletter is not taken off the site.' }, 409);
      await prisma.newsletter.update({ where: { id }, data: { status: 'PUBLISHED', ...(n.emailState === 'paused' && { emailState: 'sending' }) } });
      await audit(g.user, 'newsletter.republish', n.title);
      refreshPublic();
      return json({ ok: true, message: 'Back on the website.' });
    }
    case 'email': {
      if (n.status !== 'PUBLISHED') return json({ error: 'Publish the newsletter first.' }, 409);
      if (n.emailState !== 'none') return json({ error: 'Emails for this newsletter were already started.' }, 409);
      const queued = await queueNewsletter(id);
      await audit(g.user, 'newsletter.email', n.title, { recipients: queued });
      refreshPublic();
      const batch = queued ? await sendNewsletterBatch({ timeBudgetMs: 5000 }) : null;
      return json({ ok: true, queued, batch, message: `${queued} subscriber email${queued === 1 ? '' : 's'} queued.` });
    }
    case 'retry': {
      const r = await prisma.newsletterDelivery.updateMany({ where: { newsletterId: id, status: 'failed' }, data: { status: 'queued', error: null, sentAt: null } });
      if (r.count) await prisma.newsletter.update({ where: { id }, data: { emailState: n.status === 'PUBLISHED' ? 'sending' : 'paused' } });
      await audit(g.user, 'newsletter.email', n.title, { retry: r.count });
      refreshPublic();
      return json({ ok: true, message: `${r.count} failed email${r.count === 1 ? '' : 's'} queued again.` });
    }
    case 'test': {
      if (!approver && n.authorId !== g.user.id) return json({ error: 'Only the writer or an admin can send a test.' }, 403);
      const to = g.user.email.endsWith('@team.bulls2bear.com') ? null : g.user.email;
      if (!mailConfigured()) return json({ error: 'Email sending is not set up yet (SMTP password missing in Netlify), so tests cannot be sent.' }, 503);
      if (!to) return json({ error: 'Your login email is a placeholder, so a test cannot reach you. Ask the super admin to change it to your real email.' }, 400);
      await sendMail(to, `[TEST] ${n.title}`, newsletterEmail(n, null));
      await audit(g.user, 'newsletter.test', n.title, { to });
      refreshPublic();
      return json({ ok: true, message: `Test sent to ${to}.` });
    }
  }
}
