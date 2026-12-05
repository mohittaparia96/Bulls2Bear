import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isStaff } from '@/lib/roles';
import AjaxForm from '@/components/AjaxForm';
import { renderNewsletter, readMinutes, plainNewsletter } from '@/lib/newsletterFormat';

export const dynamic = 'force-dynamic';

type P = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const n = await prisma.newsletter.findUnique({ where: { slug } });
  if (!n) return null;
  if (n.status === 'PUBLISHED') return n;
  // Team members can open drafts and pending issues to check them.
  const u = await getCurrentUser();
  return u && isStaff(u.role) ? n : null;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const n = await load((await params).slug);
  if (!n) return { title: 'Newsletter' };
  return {
    title: n.title,
    description: n.summary || plainNewsletter(n.body).slice(0, 160),
    openGraph: { title: n.title, description: n.summary || undefined, images: n.coverUrl ? [n.coverUrl] : undefined, type: 'article' },
    ...(n.status !== 'PUBLISHED' && { robots: { index: false } }),
  };
}

export default async function NewsletterIssue({ params }: P) {
  const n = await load((await params).slug);
  if (!n) notFound();
  return (
    <div className="wrap" style={{ paddingBottom: 90 }}>
      {n.status !== 'PUBLISHED' && <p className="admin-note note-warning" style={{ marginTop: 24 }}><span>Team preview: this issue is <b>not public</b> yet ({n.status.toLowerCase()}).</span></p>}
      <article className="nl-article">
        <Link href="/newsletter" className="muted" style={{ fontSize: 14 }}>← All issues</Link>
        <p className="eyebrow" style={{ marginTop: 18 }}>bulls2bear weekly · {n.publishedAt ? n.publishedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Draft'} · {readMinutes(n.body)} min read</p>
        {n.coverUrl && <img src={n.coverUrl} alt="" className="nl-cover" />}
        <h1>{n.title}</h1>
        {n.summary && <p className="nl-summary">{n.summary}</p>}
        {/* renderNewsletter escapes all text, so this HTML is safe. */}
        <div className="nl-body" dangerouslySetInnerHTML={{ __html: renderNewsletter(n.body) }} />
        <div className="admin-card" style={{ marginTop: 40 }}>
          <h3>Get the next issue in your inbox</h3>
          <p className="muted" style={{ fontSize: 14 }}>One short lesson a week. Unsubscribe any time.</p>
          <AjaxForm endpoint="/api/newsletter" className="newsletter nl-subscribe" compact>
            <input className="input" name="email" type="email" required placeholder="you@email.com" aria-label="Email" />
            <button className="btn btn-primary">Subscribe free</button>
          </AjaxForm>
        </div>
        <p className="muted" style={{ fontSize: 12.5, marginTop: 24 }}>Educational content only. Not investment advice. bulls2bear is not a SEBI-registered investment adviser.</p>
      </article>
    </div>
  );
}
