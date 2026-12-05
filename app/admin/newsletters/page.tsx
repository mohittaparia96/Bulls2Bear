import { prisma } from '@/lib/prisma';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/roles';
import { flag } from '@/lib/settings';
import { mailConfigured } from '@/lib/mail';
import { cloudinaryReady } from '@/lib/cloudinary';
import { emailsLeftToday } from '@/lib/newsletter';
import AdminShell from '@/components/admin/AdminShell';
import NewsletterManager from './NewsletterManager';

export const metadata = { title: 'Newsletters', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function NewslettersPage() {
  const user = await requireStaff('newsletter.write', '/admin/newsletters');
  const approver = can(user.role, 'newsletter.approve');
  const [letters, subscribers, quota, emailsOn, contentOn, cloudOn] = await Promise.all([
    prisma.newsletter.findMany({ orderBy: [{ updatedAt: 'desc' }], take: 200 }),
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    emailsLeftToday(), flag('newsletter.email'), flag('newsletter.content'), flag('uploads.cloudinary'),
  ]);
  return (
    <AdminShell user={user} active="newsletters" title="Newsletters"
      intro={approver ? 'Write weekly newsletters, review ones the team sends for approval, then publish them on the site and email subscribers.'
        : 'Write weekly newsletters and send them for approval. An admin publishes them on the site and emails subscribers.'}>
      <NewsletterManager
        me={{ id: user.id, role: user.role }}
        approver={approver}
        blocked={user.role === 'CONTENT' && !contentOn}
        info={{ subscribers, left: quota.left, limit: quota.limit, smtp: mailConfigured(), emailsOn, cloudinary: cloudinaryReady() && cloudOn }}
        letters={letters.map((l) => ({
          id: l.id, slug: l.slug, title: l.title, summary: l.summary, body: l.body, coverUrl: l.coverUrl, status: l.status,
          authorId: l.authorId, authorName: l.authorName, reviewedByEmail: l.reviewedByEmail, reviewNote: l.reviewNote,
          submittedAt: l.submittedAt?.toISOString() ?? null, publishedAt: l.publishedAt?.toISOString() ?? null, updatedAt: l.updatedAt.toISOString(),
          emailState: l.emailState, emailTotal: l.emailTotal, emailSent: l.emailSent, emailFailed: l.emailFailed,
        }))}
      />
    </AdminShell>
  );
}
