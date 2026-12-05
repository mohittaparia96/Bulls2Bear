'use client';
import { useState } from 'react';

/** A button (not an automatic action) so email link scanners cannot unsubscribe people by accident. */
export default function UnsubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  async function go() {
    setState('busy');
    try {
      const r = await fetch('/api/newsletter/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token }) });
      setState(r.ok ? 'done' : 'error');
    } catch { setState('error'); }
  }
  if (state === 'done') return <p className="okmsg" style={{ fontSize: 16 }}>Done. You won&apos;t get any more newsletters. You can subscribe again any time from the website.</p>;
  return (
    <>
      <p className="muted">You&apos;ll stop getting the weekly bulls2bear newsletter by email. Past issues stay on the website.</p>
      <button type="button" className="btn btn-primary" disabled={state === 'busy'} onClick={go}>{state === 'busy' ? 'Unsubscribing…' : 'Yes, unsubscribe me'}</button>
      {state === 'error' && <p className="err">Something went wrong. Please try again, or write to info@bulls2bear.com.</p>}
    </>
  );
}
