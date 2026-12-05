import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { siteStats } from '@/lib/queries';
import { prisma } from '@/lib/prisma';
import { team, vision, mission, contact, phones, intro, tagline, standFor, whatWeDo, howWeDoIt } from '@/data/site';

export const metadata: Metadata = { title: 'About us', description: 'bulls2bear is a stock-market education platform founded by two Chartered Accountants with 28 years of combined derivatives-market experience. Education only, no tips.', alternates: { canonical: '/about' } };
export const revalidate = 300;

const material = [
  { ic: '🚀', t: 'Free starter course', d: 'Market Basics Starter Kit: 4 free lessons.', href: '/courses/market-basics-starter', cta: 'Start free' },
  { ic: '⚡', t: 'Shorts library', d: 'Free 60-second concept videos.', href: '/shorts', cta: 'Watch' },
  { ic: '🔬', t: 'Segment explainers', d: 'Stocks, F&O, commodity, currency, MF and IPO.', href: '/research', cta: 'Read' },
  { ic: '📄', t: 'Course brochure (PDF)', d: 'All courses, syllabus and pricing in one file.', href: '', cta: 'Coming soon' },
];

export default async function AboutPage() {
  const [stats, shorts] = await Promise.all([siteStats(), prisma.short.count({ where: { published: true } })]);

  return (
    <>
      <section className="about-hero wrap">
        <span className="kicker">👋 About Bulls2Bear</span>
        <h1>Bulls2Bear – <span className="grad-text">{tagline}</span></h1>
        {intro.map((t, i) => <p key={t} style={i ? { marginTop: 14 } : undefined}>{t}</p>)}
        <div className="seg-tabs" style={{ justifyContent: 'center', marginTop: 26 }}>
          {[['founders', '🤝 Founders'], ['stand-for', '🧭 What we stand for'], ['vision', '🔭 Vision'], ['mission', '🎯 Mission'], ['what-we-do', '🛠️ What we do'], ['how', '🪜 How we do it'], ['material', '📚 Material'], ['contact', '📍 Contact']].map(([id, l]) => (
            <a key={id} href={`#${id}`} className="chip">{l}</a>
          ))}
        </div>
        <div className="about-banner reveal">
          <Image src="/logo-wide.jpg" alt="A bull and a bear face off over a candlestick chart" width={840} height={440} priority />
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 40 }}>
        <div className="stats reveal">
          <div className="stat acc-green"><span className="emoji">🎓</span><b>{stats.courses}</b><span>Courses</span></div>
          <div className="stat acc-gold"><span className="emoji">⚡</span><b>{shorts}</b><span>60-second shorts</span></div>
          <div className="stat acc-cyan"><span className="emoji">⏱</span><b>{stats.hours}h+</b><span>Of video lessons</span></div>
          <div className="stat acc-violet"><span className="emoji">🎁</span><b>{stats.free}</b><span>Free lessons</span></div>
        </div>
      </section>

      <section className="section section-alt anchor" id="founders">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">🤝 Our founders</span><h2>Two Chartered Accountants, <em>28 years in derivatives.</em></h2></div>
            <p>Complementary financial expertise, one shared vision.</p>
          </div>
          <div className="team founders">
            {team.map((m) => (
              <div className={`member acc-${m.accent} reveal`} key={m.name}>
                {m.photo ? <img src={m.photo} alt={m.name} className="avatar" style={{ objectFit: 'cover' }} /> : <span className="avatar">{m.initials}</span>}
                <h3>{m.name}</h3>
                <span className="kicker" style={{ marginTop: 10 }}>{m.role}</span>
                <div><span className="chip" style={{ marginTop: 12 }}>{m.exp}</span></div>
                <p>{m.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section anchor" id="stand-for">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">🧭 What we stand for</span><h2>Our areas of <em>focus.</em></h2></div>
            <p>Where we put our knowledge and energy.</p>
          </div>
          <div className="how-grid">
            {standFor.map((v) => (
              <div className={`feature acc-${v.accent} reveal`} key={v.t}><div className="ic">{v.ic}</div><div><h4>{v.t}</h4><p>{v.d}</p></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt anchor" id="vision">
        <div className="wrap vm-grid">
          <div className="vm-card acc-green reveal">
            <span className="kicker">🔭 Our vision</span>
            <p className="vm-statement">{vision}</p>
          </div>
          <div className="vm-card acc-gold reveal" id="mission">
            <span className="kicker">🎯 Our mission</span>
            <p className="vm-statement">{mission}</p>
          </div>
        </div>
      </section>

      <section className="section anchor" id="what-we-do">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">🛠️ What we do</span><h2>Educate. Empower. <em>Enable.</em></h2></div>
            <p>Three ways we help you build knowledge, confidence and wealth.</p>
          </div>
          <div className="steps">
            {whatWeDo.map((w, i) => (
              <Link href={w.href} className={`step acc-${w.accent} reveal`} key={w.t}>
                <div className="ic">{w.ic}</div>
                <span className="n">0{i + 1}</span>
                <h3>{w.t}</h3>
                <p>{w.d}</p>
                <p className="link" style={{ marginTop: 14, fontSize: 14 }}>Explore →</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt anchor" id="how">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">🪜 How we do it</span><h2>Our <em>approach.</em></h2></div>
            <p>Practical, structured and risk-first.</p>
          </div>
          <div className="how-grid">
            {howWeDoIt.map((h, i) => (
              <div className={`feature acc-${['green', 'gold', 'cyan', 'violet', 'pink', 'lime'][i]} reveal`} key={h.t}><div className="ic">{h.ic}</div><div><h4>{h.t}</h4><p>{h.d}</p></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section anchor" id="material">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">📚 Material</span><h2>Learning <em>material.</em></h2></div>
            <p>Free resources to start with today.</p>
          </div>
          <div className="steps">
            {material.map((m, i) => {
              const inner = (<><div className="ic">{m.ic}</div><h3>{m.t}</h3><p>{m.d}</p><p className={m.href ? 'link' : 'muted'} style={{ marginTop: 14, fontSize: 14 }}>{m.cta}{m.href && ' →'}</p></>);
              const cls = `step acc-${['lime', 'gold', 'cyan', 'violet'][i]} reveal`;
              return m.href ? <Link href={m.href} className={cls} key={m.t}>{inner}</Link> : <div className={cls} key={m.t}>{inner}</div>;
            })}
          </div>
        </div>
      </section>

      <section className="section anchor" id="contact">
        <div className="wrap">
          <div className="section-head">
            <div><span className="kicker">📍 Contact</span><h2>Reach <em>us.</em></h2></div>
            <p>{contact.hours}</p>
          </div>
          <div className="steps contact-cards">
            <a href={`mailto:${contact.email}`} className="step acc-green"><div className="ic">✉️</div><h3>Email</h3><p>{contact.email}</p></a>
            <div className="step acc-gold"><div className="ic">📞</div><h3>Phone</h3>{phones.map((p) => <p key={p.href}><a href={p.href} className="link">{p.label}</a></p>)}</div>
            <a href={contact.mapHref} target="_blank" rel="noopener noreferrer" className="step acc-cyan"><div className="ic">📍</div><h3>Address</h3>{contact.addressLines.map((l) => <p key={l}>{l}</p>)}<p className="link" style={{ marginTop: 10, fontSize: 14 }}>Open in Maps →</p></a>
          </div>
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 100 }}>
        <div className="cta-band reveal">
          <h2>Ready to start <span className="grad-text">learning?</span></h2>
          <p>Begin with our free starter course or a 60-second short. No card needed.</p>
          <div className="hero-actions" style={{ justifyContent: 'center', marginTop: 0 }}>
            <Link href="/courses/market-basics-starter" className="btn btn-primary btn-lg">🚀 Start the free course</Link>
            <Link href="/support" className="btn btn-ghost btn-lg">Talk to us</Link>
          </div>
        </div>
      </section>
    </>
  );
}
