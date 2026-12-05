import 'server-only';
import { prisma } from './prisma';
import { config } from './config';
import { flag, num } from './settings';
import { mailConfigured, mailFrom, smtpTransport, escapeHtml } from './mail';
import { renderNewsletter, plainNewsletter } from './newsletterFormat';

export const NL_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft', PENDING: 'Waiting for approval', REJECTED: 'Changes requested', PUBLISHED: 'Published', UNPUBLISHED: 'Taken off site',
};

/** Who may change a newsletter in its current state. Approvers can always edit; writers only before approval. */
export function canEdit(n: { status: string; authorId: string | null }, user: { id: string; role: string }, approver: boolean) {
  if (approver) return true;
  return ['DRAFT', 'REJECTED', 'PENDING'].includes(n.status) && n.authorId === user.id;
}

export const unsubscribeUrl = (token: string) => `${config.appUrl}/newsletter/unsubscribe?t=${encodeURIComponent(token)}`;
const oneClickUrl = (token: string) => `${config.appUrl}/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}`;

/** Full email HTML for one subscriber. */
export function newsletterEmail(n: { title: string; summary: string; body: string; slug: string; coverUrl: string | null }, token: string | null) {
  const url = `${config.appUrl}/newsletter/${n.slug}`;
  const cover = n.coverUrl ? `<img src="${escapeHtml(n.coverUrl)}" alt="" style="display:block;width:100%;height:auto;border-radius:12px;margin:0 0 20px" />` : '';
  const unsub = token
    ? `<a href="${unsubscribeUrl(token)}" style="color:#6b7280">Unsubscribe</a>`
    : '<span style="color:#6b7280">Unsubscribe link appears here for subscribers</span>';
  return `<!doctype html><html><body style="margin:0;background:#05070a">
<div style="background:#05070a;padding:28px 14px;font-family:Arial,Helvetica,sans-serif;color:#e5e7eb">
  <div style="max-width:600px;margin:auto;background:#0d1117;border:1px solid #1f2937;border-radius:16px;padding:30px">
    <p style="margin:0 0 18px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#2fd897;font-weight:bold">bulls2bear weekly</p>
    ${cover}
    <h1 style="margin:0 0 10px;font-size:26px;line-height:1.25;color:#ffffff">${escapeHtml(n.title)}</h1>
    ${n.summary ? `<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#9ca3af">${escapeHtml(n.summary)}</p>` : ''}
    ${renderNewsletter(n.body, 'email')}
    <p style="margin:26px 0 0"><a href="${url}" style="display:inline-block;background:#2fd897;color:#05070a;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px">Read on the website</a></p>
    <p style="margin-top:30px;font-size:12px;line-height:1.6;color:#6b7280">You get this because you subscribed at bulls2bear.com. Educational content only, not investment advice.<br/>
    bulls2bear · info@bulls2bear.com · ${unsub}</p>
  </div>
</div></body></html>`;
}

export function newsletterText(n: { title: string; body: string; slug: string }, token: string | null) {
  return `${n.title}\n\n${plainNewsletter(n.body)}\n\nRead online: ${config.appUrl}/newsletter/${n.slug}\n${token ? `Unsubscribe: ${unsubscribeUrl(token)}\n` : ''}`;
}

/** Creates one queued email per active subscriber. Safe to call twice: existing rows are kept. */
export async function queueNewsletter(newsletterId: string) {
  // Every subscriber needs a personal unsubscribe key before the first email goes out.
  await prisma.$executeRaw`UPDATE "NewsletterSubscriber" SET "token" = md5(random()::text || clock_timestamp()::text || "id") WHERE "token" IS NULL`;
  const subs = await prisma.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, select: { email: true } });
  if (subs.length) {
    await prisma.newsletterDelivery.createMany({ data: subs.map((s) => ({ newsletterId, email: s.email })), skipDuplicates: true });
  }
  const total = await prisma.newsletterDelivery.count({ where: { newsletterId } });
  await prisma.newsletter.update({ where: { id: newsletterId }, data: { emailState: total ? 'sending' : 'done', emailTotal: total } });
  return total;
}

async function refreshCounts(newsletterId: string) {
  const rows = await prisma.newsletterDelivery.groupBy({ by: ['status'], where: { newsletterId }, _count: { _all: true } });
  const c = Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Record<string, number>;
  const open = (c.queued ?? 0) + (c.sending ?? 0);
  const n = await prisma.newsletter.findUnique({ where: { id: newsletterId }, select: { emailState: true } });
  await prisma.newsletter.update({
    where: { id: newsletterId },
    data: {
      emailSent: c.sent ?? 0, emailFailed: c.failed ?? 0,
      emailTotal: Object.values(c).reduce((a, b) => a + b, 0),
      ...(open === 0 && n?.emailState !== 'none' ? { emailState: 'done' } : {}),
    },
  });
}

/** How many more emails may go out in the next 24 hours. */
export async function emailsLeftToday() {
  const limit = await num('newsletter.dailyLimit');
  const used = await prisma.newsletterDelivery.count({
    where: { status: { in: ['sent', 'sending', 'failed'] }, sentAt: { gte: new Date(Date.now() - 864e5) } },
  });
  return { limit, used, left: Math.max(0, limit - used) };
}

export type BatchResult = { sent: number; failed: number; remaining: number; stopped?: string };

/**
 * Sends the next few queued newsletter emails within a time budget (serverless functions stop after ~10 s).
 * Rows are claimed with SKIP LOCKED so the admin page and the daily job never send the same email twice.
 */
export async function sendNewsletterBatch(opts: { timeBudgetMs?: number; max?: number } = {}): Promise<BatchResult> {
  const budget = opts.timeBudgetMs ?? 7000;
  const started = Date.now();
  const remainingCount = () => prisma.newsletterDelivery.count({ where: { status: { in: ['queued', 'sending'] }, newsletter: { status: 'PUBLISHED' } } });

  // Emails claimed by a run that was cut off more than 15 minutes ago go back in the queue.
  await prisma.newsletterDelivery.updateMany({ where: { status: 'sending', sentAt: { lt: new Date(Date.now() - 15 * 60_000) } }, data: { status: 'queued', sentAt: null } });

  if (!(await flag('newsletter.email'))) return { sent: 0, failed: 0, remaining: await remainingCount(), stopped: 'Newsletter emails are switched off on the control board.' };
  if (!mailConfigured()) return { sent: 0, failed: 0, remaining: await remainingCount(), stopped: 'Email sending is not set up yet (SMTP password missing in Netlify). Emails will go out once it is added.' };
  const quota = await emailsLeftToday();
  if (quota.left <= 0) return { sent: 0, failed: 0, remaining: await remainingCount(), stopped: `Today's limit of ${quota.limit} emails is used up. The rest go out automatically tomorrow.` };

  const take = Math.min(opts.max ?? 40, quota.left);
  const claimed = await prisma.$queryRaw<{ id: string; email: string; newsletterId: string }[]>`
    UPDATE "NewsletterDelivery" SET "status" = 'sending', "sentAt" = NOW()
    WHERE "id" IN (
      SELECT d."id" FROM "NewsletterDelivery" d
      JOIN "Newsletter" n ON n."id" = d."newsletterId"
      WHERE d."status" = 'queued' AND n."status" = 'PUBLISHED' AND n."emailState" = 'sending'
      ORDER BY n."publishedAt" ASC, d."createdAt" ASC
      LIMIT ${take}
      FOR UPDATE OF d SKIP LOCKED
    )
    RETURNING "id", "email", "newsletterId"`;
  if (!claimed.length) return { sent: 0, failed: 0, remaining: await remainingCount() };

  const letters = new Map((await prisma.newsletter.findMany({ where: { id: { in: [...new Set(claimed.map((c) => c.newsletterId))] } } })).map((n) => [n.id, n]));
  const subs = new Map((await prisma.newsletterSubscriber.findMany({ where: { email: { in: claimed.map((c) => c.email) } } })).map((s) => [s.email, s]));
  const transport = smtpTransport();
  let sent = 0, failed = 0, i = 0;
  try {
    for (; i < claimed.length; i++) {
      if (Date.now() - started > budget) break;
      const d = claimed[i];
      const n = letters.get(d.newsletterId)!;
      const sub = subs.get(d.email);
      if (!sub || sub.unsubscribedAt || !sub.token) {
        await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: 'skipped', error: 'Unsubscribed' } });
        continue;
      }
      try {
        await transport.sendMail({
          from: mailFrom(), to: d.email, subject: n.title,
          html: newsletterEmail(n, sub.token), text: newsletterText(n, sub.token),
          headers: {
            'List-Unsubscribe': `<${oneClickUrl(sub.token)}>, <mailto:${config.contactEmail}?subject=unsubscribe>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        });
        await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: 'sent', sentAt: new Date(), error: null } });
        sent++;
      } catch (e) {
        const msg = (e as Error).message?.slice(0, 300) ?? 'Send failed';
        await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: 'failed', error: msg } });
        failed++;
        // The mail server refusing logins or rate-limiting us: stop and try again later instead of failing everyone.
        if (/auth|535|421|450|451|454|limit|too many/i.test(msg)) { i++; break; }
      }
    }
  } finally {
    transport.close();
    // Anything claimed but not attempted goes straight back in the queue.
    const unsent = claimed.slice(i).map((c) => c.id);
    if (unsent.length) await prisma.newsletterDelivery.updateMany({ where: { id: { in: unsent }, status: 'sending' }, data: { status: 'queued', sentAt: null } });
    for (const id of letters.keys()) await refreshCounts(id);
  }
  return { sent, failed, remaining: await remainingCount() };
}

/** Unique, readable web address for a newsletter. */
export async function uniqueSlug(title: string, ignoreId?: string) {
  const base = (title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'newsletter');
  let slug = base;
  for (let i = 2; ; i++) {
    const hit = await prisma.newsletter.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}
