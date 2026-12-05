'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useMe } from './Me';
import BuyButton from './BuyButton';
import WaitlistForm from './WaitlistForm';
import { inr } from '@/lib/format';

export type BoxCourse = {
  id: string; slug: string; title: string; pricePaise: number; mrpPaise: number; off: number; offerLabel: string | null;
  chapters: { id: string; slug: string; isFree: boolean }[]; firstFreeSlug: string | null;
};

/** Price / buy / continue box on a course page. Personal state is filled in the browser; the page is cached. */
export default function CourseBuyBox({ course, paymentsOpen, whatsapp }: { course: BoxCourse; paymentsOpen: boolean; whatsapp: string | null }) {
  const me = useMe();
  const [purchased, setPurchased] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('purchased')) { setPurchased(true); me.reload(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const owned = me.owned.has(course.id);
  const isFree = course.pricePaise === 0;
  const doneCount = course.chapters.filter((c) => me.done.has(c.id)).length;
  const nextUp = course.chapters.find((c) => !me.done.has(c.id)) ?? course.chapters[0];
  const learnHref = nextUp ? `/learn/${course.slug}/${nextUp.slug}` : `/courses/${course.slug}`;

  return (
    <div className="buy-body">
      {purchased && <p className="notice ok" style={{ marginBottom: 14 }}>🎉 Payment successful. You now have access to this course; a receipt has been emailed to you.</p>}
      {owned && !isFree ? (
        <>
          <p className="green" style={{ fontWeight: 800 }}>✓ You own this course</p>
          <Link href={learnHref} className="btn btn-primary btn-lg btn-block">{doneCount ? 'Continue learning →' : 'Start learning →'}</Link>
          <div className="bar"><i style={{ width: `${Math.round((doneCount / Math.max(1, course.chapters.length)) * 100)}%` }} /></div>
          <p className="muted" style={{ fontSize: 13 }}>{doneCount} of {course.chapters.length} chapters completed</p>
        </>
      ) : isFree ? (
        <>
          <div className="price free-price">FREE</div>
          <Link href={learnHref} className="btn btn-primary btn-lg btn-block">{doneCount ? 'Continue learning →' : '🚀 Start free course'}</Link>
          <div className="buy-includes">
            <span>All {course.chapters.length} chapters, no payment needed</span>
            <span>{me.user ? 'Progress saved to your account' : 'Sign up free to save your progress'}</span>
            <span>Watch on mobile, tablet &amp; desktop</span>
          </div>
        </>
      ) : (
        <>
          <div className="price">{inr(course.pricePaise)}{course.off > 0 && <><s>{inr(course.mrpPaise)}</s><span className="off">{course.off}% OFF</span></>}</div>
          {course.offerLabel && course.off > 0 && <p className="muted" style={{ fontSize: 13, margin: '-4px 0 10px' }}>⏳ {course.offerLabel}</p>}
          {paymentsOpen
            ? <BuyButton courseId={course.id} courseSlug={course.slug} price={course.pricePaise} loggedIn={!!me.user} />
            : <WaitlistForm courseId={course.id} courseTitle={course.title} email={me.user?.email} />}
          {course.firstFreeSlug && <Link href={`/learn/${course.slug}/${course.firstFreeSlug}`} className="btn btn-ghost btn-block">▶ Watch free preview</Link>}
          <div className="buy-includes">
            <span>Access to all {course.chapters.length} chapters</span>
            <span>Future updates to this course included</span>
            <span>Watch on mobile, tablet &amp; desktop</span>
            <span>Progress tracking &amp; resume playback</span>
          </div>
          {paymentsOpen && <p className="secure-note">🔒 Secure payment by Razorpay · UPI · Cards · Net banking</p>}
          <p className="secure-note">↩ 7-day refund if you&apos;ve watched under 25%. <Link href="/refund-policy" className="link">Refund policy</Link></p>
        </>
      )}
      {whatsapp && !owned && <a className="btn btn-ghost btn-block" style={{ marginTop: 8 }} href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi bulls2bear, I have a question about "${course.title}".`)}`} target="_blank" rel="noopener noreferrer">💬 Ask on WhatsApp</a>}
    </div>
  );
}

/** Chapter status (done / free / play / locked) for the curriculum list. */
export function ChapterState({ courseId, chapterId, isFree }: { courseId: string; chapterId: string; isFree: boolean }) {
  const me = useMe();
  const owned = me.owned.has(courseId);
  if (me.done.has(chapterId)) return <span className="state done">Done</span>;
  if (isFree && !owned) return <span className="state free">▶ Free</span>;
  if (owned || isFree) return <span className="state free">▶ Play</span>;
  return <span className="state locked">🔒 Locked</span>;
}

export function ChapterNum({ chapterId, n }: { chapterId: string; n: number }) {
  return <>{useMe().done.has(chapterId) ? '✓' : n}</>;
}

export function ChapterAction({ courseId, href, isFree }: { courseId: string; href: string; isFree: boolean }) {
  const open = useMe().owned.has(courseId) || isFree;
  return open
    ? <Link href={href} className="btn btn-primary btn-sm">▶ Play chapter</Link>
    : <Link href={href} className="btn btn-ghost btn-sm">🔒 Unlock to watch</Link>;
}

/** Mobile-only sticky bar so the price and main action are always one tap away. */
export function MobileBuyBar({ course, paymentsOpen }: { course: BoxCourse; paymentsOpen: boolean }) {
  const me = useMe();
  if (me.owned.has(course.id)) return null;
  const isFree = course.pricePaise === 0;
  const href = course.firstFreeSlug ? `/learn/${course.slug}/${course.firstFreeSlug}` : `/courses/${course.slug}#buy`;
  return (
    <div className="mobile-buy-bar">
      <div><b>{isFree ? 'FREE' : inr(course.pricePaise)}</b>{!isFree && course.off > 0 && <s>{inr(course.mrpPaise)}</s>}</div>
      {isFree
        ? <Link href={href} className="btn btn-primary btn-sm">Start free</Link>
        : <>
            {course.firstFreeSlug && <Link href={href} className="btn btn-ghost btn-sm">Free preview</Link>}
            <a href="#buy" className="btn btn-primary btn-sm">{paymentsOpen ? 'Buy' : 'Join waitlist'}</a>
          </>}
    </div>
  );
}
