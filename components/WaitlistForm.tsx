'use client';
import { useState } from 'react';

/** Shown instead of "Buy" until online payments are live, so interested buyers are not lost. */
export default function WaitlistForm({ courseId, courseTitle, email }: { courseId?: string; courseTitle?: string; email?: string }) {
  const [state, setState] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setState(null);
    const fd = new FormData(e.currentTarget);
    try {
      const r = await fetch('/api/waitlist', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fd.get('email'), courseId, newsletter: fd.get('newsletter') === 'yes', utm: readUtm() }),
      });
      const d = await r.json().catch(() => ({}));
      setState({ ok: r.ok, msg: d.message || d.error || 'Something went wrong.' });
      if (r.ok) window.dispatchEvent(new CustomEvent('b2b:track', { detail: { event: 'join_waitlist', course: courseTitle } }));
    } catch { setState({ ok: false, msg: 'Network error. Please try again.' }); }
    setBusy(false);
  }
  if (state?.ok) return <p className="notice ok" role="status">{state.msg}</p>;
  return (
    <form onSubmit={submit} className="waitlist" id="buy">
      <p className="muted" style={{ fontSize: 13.5, margin: '0 0 8px' }}>Online enrolment opens soon. Join the waitlist and we&apos;ll email you first{courseTitle ? ' when this course opens' : ''}.</p>
      <input className="input" name="email" type="email" required defaultValue={email} placeholder="you@email.com" aria-label="Email" />
      <label className="check" style={{ fontSize: 13 }}><input type="checkbox" name="newsletter" value="yes" /> <span>Also send me the weekly newsletter</span></label>
      <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Saving…' : 'Join the waitlist'}</button>
      {state && <p className="notice err" role="status">{state.msg}</p>}
    </form>
  );
}

/** First-touch campaign info saved by the analytics component (utm_source etc.). */
export function readUtm(): Record<string, string> | undefined {
  try { const v = localStorage.getItem('b2b_utm'); return v ? JSON.parse(v) : undefined; } catch { return undefined; }
}
