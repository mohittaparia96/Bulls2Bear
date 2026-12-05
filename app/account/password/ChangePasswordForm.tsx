'use client';
import { useState } from 'react';

export default function ChangePasswordForm({ next }: { next: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('next') !== f.get('confirm')) { setMsg({ ok: false, text: 'The new passwords do not match.' }); return; }
    setBusy(true); setMsg(null);
    const r = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: f.get('current'), next: f.get('next') }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: d.error || 'Could not change the password.' }); return; }
    window.location.href = next;
  }
  return (
    <form onSubmit={submit} className="form-grid" style={{ marginTop: 26 }}>
      <label className="field">Current password<input name="current" type="password" autoComplete="current-password" required /></label>
      <label className="field">New password<input name="next" type="password" autoComplete="new-password" minLength={10} required /></label>
      <label className="field">Repeat new password<input name="confirm" type="password" autoComplete="new-password" minLength={10} required /></label>
      <p className="muted" style={{ fontSize: 13 }}>At least 10 characters, with a letter and a number.</p>
      {msg && <p style={{ color: msg.ok ? 'var(--green)' : 'var(--red, #ff6b6b)' }}>{msg.text}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
    </form>
  );
}
