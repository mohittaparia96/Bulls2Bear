import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import AjaxForm from '@/components/AjaxForm';
import { readMinutes } from '@/lib/newsletterFormat';

export const metadata: Metadata = { title: 'Weekly newsletter', description: 'One short, practical stock-market lesson every week from bulls2bear. Read past issues or subscribe free.', alternates: { canonical: '/newsletter' } };
export const revalidate = 300;

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export default async function NewsletterList() {
  const letters = await prisma.newsletter.findMany({ where: { status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take: 100 });
  return (
    <div className="wrap" style={{ paddingBottom: 90 }}>
      <div className="page-head">
        <span className="kicker">📰 Weekly newsletter</span>
        <h1>One practical market lesson, <span className="grad-text">every week.</span></h1>
        <p>Read every issue here, or get it in your inbox. No spam, no tips. Unsubscribe any time.</p>
        <AjaxForm endpoint="/api/newsletter" className="newsletter nl-subscribe" compact>
          <input className="input" name="email" type="email" required placeholder="you@email.com" aria-label="Email" />
          <button className="btn btn-primary">Subscribe free</button>
        </AjaxForm>
      </div>
      {letters.length === 0 ? <p className="muted">The first issue is on its way. Subscribe to get it.</p> : (
        <div className="nl-list">
          {letters.map((l) => (
            <Link key={l.id} href={`/newsletter/${l.slug}`} className="nl-card">
              {l.coverUrl && <img src={l.coverUrl} alt="" loading="lazy" />}
              <div>
                <small className="muted">{l.publishedAt ? day(l.publishedAt) : ''} · {readMinutes(l.body)} min read</small>
                <h3>{l.title}</h3>
                {l.summary && <p>{l.summary}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
