// Shared layout for share images (1200×630) rendered with next/og.
// No emoji here: rendering them downloads artwork from a CDN, which would make builds depend on that CDN.
export function Card({ kicker, title, sub }: { kicker: string; title: string; sub: string }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#05070a 0%,#0b1a14 60%,#0d2a1d 100%)', color: '#fff', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 34, fontWeight: 800, color: '#2fd897', letterSpacing: 2 }}>
        <span style={{ width: 18, height: 18, borderRadius: 9, background: '#2fd897' }} />{kicker.toUpperCase()}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
        <div style={{ fontSize: title.length > 40 ? 64 : 78, fontWeight: 800, lineHeight: 1.08, maxWidth: 1050 }}>{title}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 30, color: '#b6c2bd' }}>
        <span>{sub}</span>
        <span style={{ color: '#2fd897', fontWeight: 700 }}>bulls2bear.com</span>
      </div>
    </div>
  );
}
