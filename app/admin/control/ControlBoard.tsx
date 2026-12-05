'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Switch = { key: string; label: string; desc: string; group: string; on: boolean };
type Member = { id: string; name: string; email: string; role: string; disabled: boolean; mustChangePassword: boolean; lastSeen: string | null };
type Log = { id: string; at: string; who: string; role: string; action: string; target: string | null; details: string | null; ip: string | null };
type Props = {
  me: string;
  switches: Switch[];
  alertPercent: number;
  dailyLimit: number;
  offerUntil: string;
  status: { razorpayKeys: boolean; cloudinary: boolean; usage: string | null };
  team: Member[];
  filter: { member: string; days: number };
  logs: Log[];
};

const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: 'Super admin', ADMIN: 'Admin', CONTENT: 'Content manager' };

async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}

function detailsText(raw: string | null) {
  if (!raw) return '';
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    return Object.entries(d).filter(([, v]) => v !== undefined).map(([k, v]) => {
      if (v && typeof v === 'object' && 'from' in (v as object)) return `${k}: ${(v as { from: unknown }).from} → ${(v as { to: unknown }).to}`;
      return `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`;
    }).join(' · ');
  } catch { return raw; }
}

export default function ControlBoard({ me, switches, alertPercent, dailyLimit, offerUntil, status, team, filter, logs }: Props) {
  const router = useRouter();
  const [sw, setSw] = useState(switches);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pct, setPct] = useState(String(alertPercent));
  const [limit, setLimit] = useState(String(dailyLimit));
  const [offer, setOffer] = useState(offerUntil);


  async function toggle(s: Switch) {
    setBusy(s.key); setMsg(null);
    try {
      await api('/api/admin/settings', 'PATCH', { key: s.key, on: !s.on });
      setSw((all) => all.map((x) => (x.key === s.key ? { ...x, on: !x.on } : x)));
      setMsg({ ok: true, text: `${s.label} switched ${!s.on ? 'ON' : 'OFF'}.` });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(null); }
  }
  async function run(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); router.refresh(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  const groups = [...new Set(sw.map((s) => s.group))];
  const qs = (m: string, d: number) => `?${new URLSearchParams({ ...(m && { member: m }), days: String(d) })}`;

  return (
    <>
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} style={{ marginTop: 6 }}>{msg.text}</p>}
      {secret && (
        <div className="admin-note note-warning" style={{ marginTop: 14 }}>
          <div>
            <b>🔑 One-time password for {secret.email}</b>
            <p>Copy it now: it will not be shown again. They must choose their own password when they log in.</p>
            <code style={{ fontSize: 17, userSelect: 'all' }}>{secret.password}</code>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSecret(null)}>I&apos;ve copied it</button>
        </div>
      )}

      <div className="admin-card">
        <h3>🎛️ Site switches</h3>
        <p className="muted" style={{ margin: '0 0 6px', fontSize: 14 }}>
          Razorpay keys: <b>{status.razorpayKeys ? 'set' : 'not set (payments cannot work until they are added in hosting settings)'}</b> ·
          Cloudinary: <b>{status.cloudinary ? `connected${status.usage ? `, ${status.usage}` : ''}` : 'not connected'}</b>
        </p>
        {groups.map((g) => (
          <div key={g} style={{ marginTop: 14 }}>
            <small className="muted" style={{ letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 700 }}>{g}</small>
            {sw.filter((s) => s.group === g).map((s) => (
              <div className="switch-row" key={s.key}>
                <div><b>{s.label}</b> <span className={`tag ${s.on ? 'tag-free' : 'tag-draft'}`}>{s.on ? 'ON' : 'OFF'}</span><p>{s.desc}</p></div>
                <button type="button" role="switch" aria-checked={s.on} aria-label={s.label} className={`toggle ${s.on ? 'on' : ''}`} disabled={busy === s.key} onClick={() => toggle(s)} />
              </div>
            ))}
          </div>
        ))}
        <div className="switch-row">
          <div><b>Storage alert</b><p>Email and notify all admins when Cloudinary usage reaches this % (once a day while it stays above).</p></div>
          <div className="admin-actions">
            <input className="input" type="number" min={50} max={99} value={pct} onChange={(e) => setPct(e.target.value)} style={{ width: 90 }} aria-label="Alert percent" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(() => api('/api/admin/settings', 'PATCH', { key: 'storage.alertPercent', value: Number(pct) }), 'Storage alert updated.')}>Save</button>
          </div>
        </div>
        <div className="switch-row">
          <div><b>Newsletter emails per day</b><p>Most emails the site sends to subscribers in 24 hours. GoDaddy Professional Email allows 500 a day through the site, so keep this below 500 to leave room for receipts and alerts. Anything above the limit goes out the next day.</p></div>
          <div className="admin-actions">
            <input className="input" type="number" min={10} max={10000} value={limit} onChange={(e) => setLimit(e.target.value)} style={{ width: 100 }} aria-label="Emails per day" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(() => api('/api/admin/settings', 'PATCH', { key: 'newsletter.dailyLimit', value: Number(limit) }), 'Daily email limit updated.')}>Save</button>
          </div>
        </div>
        <div className="switch-row">
          <div><b>Launch offer end date</b><p>While set and in the future, courses show the MRP struck through with "Launch price until …". Empty = only the real price is shown (recommended unless you run a genuine, dated offer).</p></div>
          <div className="admin-actions">
            <input className="input" type="date" value={offer} onChange={(e) => setOffer(e.target.value)} aria-label="Offer end date" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(() => api('/api/admin/settings', 'PATCH', { key: 'pricing.offerUntil', text: offer }), offer ? 'Launch offer set.' : 'Launch offer removed.')}>Save</button>
          </div>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-row">
          <h3>👥 Team logins</h3>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : '＋ Add team member'}</button>
        </div>
        {adding && (
          <form className="form-row" style={{ marginTop: 14, gridTemplateColumns: '1fr 1.4fr 1fr auto', alignItems: 'end' }}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const email = String(f.get('email'));
              try {
                const d = await api('/api/admin/team', 'POST', { name: f.get('name'), email, role: f.get('role') });
                setSecret({ email, password: d.password }); setAdding(false); router.refresh();
              } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
            }}>
            <label className="field">Name<input name="name" required minLength={2} /></label>
            <label className="field">Login email<input name="email" type="email" required /></label>
            <label className="field">Role<select name="role" defaultValue="CONTENT"><option value="ADMIN">Admin</option><option value="CONTENT">Content manager</option><option value="SUPER_ADMIN">Super admin</option></select></label>
            <button className="btn btn-primary">Create</button>
          </form>
        )}
        <div className="table-wrap" style={{ marginTop: 14 }}><table>
          <thead><tr><th>Name</th><th>Login email</th><th>Role</th><th>Status</th><th>Last active</th><th></th></tr></thead>
          <tbody>
            {team.map((t) => editing === t.id ? (
              <tr key={t.id}><td colSpan={6}>
                <form className="form-row" style={{ gridTemplateColumns: '1fr 1.4fr 1fr auto auto', alignItems: 'end' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run(async () => { await api(`/api/admin/team/${t.id}`, 'PATCH', { name: f.get('name'), email: f.get('email'), role: f.get('role') }); setEditing(null); }, 'Team member updated. They have been signed out and must log in with the new details.');
                  }}>
                  <label className="field">Name<input name="name" defaultValue={t.name} required /></label>
                  <label className="field">Login email<input name="email" type="email" defaultValue={t.email} required /></label>
                  <label className="field">Role<select name="role" defaultValue={t.role} disabled={t.id === me}><option value="SUPER_ADMIN">Super admin</option><option value="ADMIN">Admin</option><option value="CONTENT">Content manager</option></select></label>
                  <button className="btn btn-primary btn-sm">Save</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              </td></tr>
            ) : (
              <tr key={t.id}>
                <td>{t.name}{t.id === me && <span className="tag tag-src">you</span>}</td>
                <td>{t.email}</td>
                <td><span className={`role-pill role-${t.role}`}>{ROLE_LABEL[t.role] ?? t.role}</span></td>
                <td>{t.disabled ? <span className="tag tag-draft">Switched off</span> : t.mustChangePassword ? <span className="tag tag-paid">Not logged in yet</span> : <span className="tag tag-free">Active</span>}</td>
                <td>{t.lastSeen ? new Date(t.lastSeen).toLocaleString('en-IN') : '—'}</td>
                <td><div className="admin-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(t.id)}>Edit</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { try { const d = await api(`/api/admin/team/${t.id}/reset`, 'POST'); setSecret({ email: t.email, password: d.password }); router.refresh(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } }}>Reset password</button>
                  {t.id !== me && <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(() => api(`/api/admin/team/${t.id}`, 'PATCH', { disabled: !t.disabled }), t.disabled ? 'Account switched on.' : 'Account switched off and signed out.')}>{t.disabled ? 'Switch on' : 'Switch off'}</button>}
                  <a className="btn btn-ghost btn-sm" href={qs(t.id, filter.days) + '#logs'}>Activity</a>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div className="admin-card" id="logs">
        <div className="admin-row">
          <h3>🧾 Activity log</h3>
          <form className="admin-actions" method="get" action="#logs">
            <select name="member" defaultValue={filter.member} className="input" style={{ width: 'auto' }} aria-label="Team member">
              <option value="">Everyone</option>
              {team.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.email})</option>)}
            </select>
            <select name="days" defaultValue={String(filter.days)} className="input" style={{ width: 'auto' }} aria-label="Period">
              {[1, 7, 30, 90, 365].map((d) => <option key={d} value={d}>Last {d} day{d > 1 ? 's' : ''}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm">Show</button>
            <a className="btn btn-primary btn-sm" href={`/api/admin/logs${qs(filter.member, filter.days)}`}>⬇ Download CSV</a>
          </form>
        </div>
        <div className="table-wrap" style={{ marginTop: 14 }}><table>
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Subject</th><th>Details</th></tr></thead>
          <tbody>
            {logs.length === 0 && <tr><td colSpan={5} className="muted">No activity in this period.</td></tr>}
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.at).toLocaleString('en-IN')}</td>
                <td>{l.who}<br /><small className="muted">{ROLE_LABEL[l.role] ?? l.role}</small></td>
                <td>{l.action}</td>
                <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{l.target ?? '—'}</td>
                <td style={{ whiteSpace: 'normal', minWidth: 200 }}><small>{detailsText(l.details)}</small></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {logs.length === 300 && <p className="muted" style={{ fontSize: 13 }}>Showing the latest 300 entries. Download the CSV for the full list.</p>}
      </div>
    </>
  );
}
