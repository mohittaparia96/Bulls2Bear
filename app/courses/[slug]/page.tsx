import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { CourseThumb } from '@/components/CourseCard';
import CourseBuyBox, { ChapterAction, ChapterNum, ChapterState, MobileBuyBar } from '@/components/CourseBuyBox';
import ShortCard from '@/components/ShortCard';
import { minutes, discountPct } from '@/lib/format';
import { launchOffer, shownMrp } from '@/lib/pricing';
import { paymentsOpen } from '@/lib/payments';
import { config } from '@/lib/config';
import { whatsappNumber } from '@/data/site';
import { courseJsonLd } from '@/lib/seo';

// Cached and shared by all visitors; personal parts (owned, progress) load in the browser.
export const revalidate = 300;
export function generateStaticParams() { return []; }

// Only published courses are public. The team previews drafts through the video manager.
const getCourse = (slug: string) =>
  prisma.course.findFirst({ where: { slug, published: true }, include: { chapters: { orderBy: { sortOrder: 'asc' } } } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await getCourse((await params).slug);
  if (!c) return {};
  const desc = c.description.length > 158 ? `${c.description.slice(0, 155)}…` : c.description;
  return {
    title: c.title, description: desc,
    alternates: { canonical: `/courses/${c.slug}` },
    openGraph: { title: `${c.title} · bulls2bear`, description: desc, images: [`/og/course/${c.slug}`], type: 'website' },
  };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course) notFound();

  const [offer, open] = await Promise.all([launchOffer(), paymentsOpen()]);
  const mrp = shownMrp(course.pricePaise, course.mrpPaise, offer.active);
  const isFreeCourse = course.pricePaise === 0;
  const total = course.chapters.reduce((s, c) => s + c.durationSec, 0);
  const freeCount = course.chapters.filter((c) => c.isFree).length;
  const outcomes: string[] = JSON.parse(course.outcomes);
  const firstFree = course.chapters.find((c) => c.isFree);
  const [index, related] = await Promise.all([
    prisma.course.findMany({ select: { id: true }, orderBy: { sortOrder: 'asc' } }).then((all) => all.findIndex((c) => c.id === course.id)),
    prisma.short.findMany({ where: { courseSlug: course.slug, published: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  const box = {
    id: course.id, slug: course.slug, title: course.title, pricePaise: course.pricePaise, mrpPaise: mrp,
    off: discountPct(course.pricePaise, mrp), offerLabel: offer.label,
    chapters: course.chapters.map((c) => ({ id: c.id, slug: c.slug, isFree: c.isFree })), firstFreeSlug: firstFree?.slug ?? null,
  };

  return (
    <>
      <section className={`course-hero acc-${course.accent}`}>
        <div className="wrap course-hero-inner">
          <div>
            <div className="crumbs"><Link href="/courses">Courses</Link> / {course.category}</div>
            <span className="pill accent" style={{ marginBottom: 16 }}>{course.icon} {course.category}</span>
            <h1 style={{ marginTop: 14 }}>{course.title}</h1>
            <p className="subtitle">{course.subtitle}</p>
            <p className="desc">{course.description}</p>
            <div className="course-facts">
              <span>📚 <b>{course.chapters.length}</b> chapters</span>
              <span>⏱ <b>{minutes(total)}</b> of video</span>
              <span>🎯 <b>{course.level}</b></span>
              <span>▶ <b>{isFreeCourse ? 'All' : freeCount}</b> free {isFreeCourse ? 'lessons' : freeCount === 1 ? 'preview' : 'previews'}</span>
              <span>👨‍🏫 {course.instructor}</span>
            </div>
          </div>

          <aside className={`buy-card course-card acc-${course.accent}`} style={{ transform: 'none' }} id="buy">
            <CourseThumb course={course} seed={index + 3} />
            <CourseBuyBox course={box} paymentsOpen={open} whatsapp={whatsappNumber} />
          </aside>
        </div>
      </section>

      <div className="wrap course-layout">
        <div className="content-section acc-stack">
          {/* Curriculum — each chapter expands to show its summary and a play/unlock action */}
          <details className="acc-block" open>
            <summary>
              <div><h2>📚 Course curriculum</h2><small>{course.chapters.length} chapters · {minutes(total)} total · tap a chapter for details</small></div>
            </summary>
            <div className="acc-body">
              {course.chapters.map((ch, i) => (
                <details key={ch.id} className="acc-item">
                  <summary>
                    <span className="num"><ChapterNum chapterId={ch.id} n={i + 1} /></span>
                    <span className="info">{ch.title}<small>⏱ {minutes(ch.durationSec)}</small></span>
                    <ChapterState courseId={course.id} chapterId={ch.id} isFree={ch.isFree} />
                    <span className="chev" aria-hidden>+</span>
                  </summary>
                  <div className="detail">
                    <span>{ch.summary}</span>
                    <ChapterAction courseId={course.id} href={`/learn/${course.slug}/${ch.slug}`} isFree={ch.isFree} />
                  </div>
                </details>
              ))}
            </div>
          </details>

          <details className="acc-block">
            <summary><div><h2>🎯 What you’ll learn</h2><small>{outcomes.length} key outcomes</small></div></summary>
            <div className="acc-body"><div className="outcomes">{outcomes.map((o) => <span key={o}>{o}</span>)}</div></div>
          </details>

          <details className="acc-block">
            <summary><div><h2>🙋 Who is this for?</h2><small>Is this course right for you?</small></div></summary>
            <div className="acc-body">
              <p className="muted" style={{ maxWidth: 680 }}>
                Retail investors and aspiring traders in India who want a structured, honest understanding of {course.category.toLowerCase()} concepts —
                without stock tips, hype or shortcuts. If you can use a smartphone trading app, you can follow this course.
              </p>
              <p className="notice info" style={{ marginTop: 18, fontSize: 13 }}>Educational content only. Not investment advice. Trading in securities, especially derivatives, involves substantial risk of loss.</p>
            </div>
          </details>

          {related.length > 0 && (
            <section style={{ marginTop: 26 }}>
              <h2 style={{ fontSize: 23, marginBottom: 6 }}>⚡ Quick previews</h2>
              <p className="muted" style={{ marginBottom: 18, fontSize: 14.5 }}>Under-a-minute shorts on topics from this course.</p>
              <div className="shorts-rail">
                {related.map((s) => <ShortCard key={s.id} short={s} href={`/shorts?play=${s.slug}`} />)}
              </div>
            </section>
          )}
        </div>
        <div />
      </div>
      <MobileBuyBar course={box} paymentsOpen={open} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: courseJsonLd(course, config.appUrl) }} />
    </>
  );
}
