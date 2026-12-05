'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { renderNewsletter, readMinutes } from '@/lib/newsletterFormat';

export type Letter = {
  id: string; slug: string; title: string; summary: string; body: string; coverUrl: string | null; status: string;
  authorId: string | null; authorName: string; reviewedByEmail: string | null; reviewNote: string | null;
  submittedAt: string | null; publishedAt: string | null; updatedAt: string;
  emailState: string; emailTotal: number; emailSent: number; emailFailed: number;
};
type Props = {
  me: { id: string; role: string };
  approver: boolean;
  blocked: boolean;
  letters: Letter[];
  info: { subscribers: number; left: number; limit: number; smtp: boolean; emailsOn: boolean; cloudinary: boolean };
};

const STATUS: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'tag-draft' },
  PENDING: { label: 'Waiting for approval', cls: 'tag-paid' },
  REJECTED: { label: 'Changes requested', cls: 'tag-bad' },
  PUBLISHED: { label: 'Published', cls: 'tag-free' },
  UNPUBLISHED: { label: 'Taken off site', cls: 'tag-draft' },
};
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}

/** Uploads an image straight from the browser to Cloudinary and returns its web address. */
async function uploadImage(file: File): Promise<string> {
  const sig = await api('/api/admin/newsletters/upload', 'POST');
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG, WebP or GIF).');
  if (file.size > sig.maxMb * 1024 * 1024) throw new Error(`Images can be up to ${sig.maxMb} MB.`);
  const fd = new FormData();
  fd.append('file', file); fd.append('api_key', sig.apiKey); fd.append('timestamp', String(sig.timestamp));
  fd.append('folder', sig.folder); fd.append('signature', sig.signature);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.secure_url) throw new Error(d.error?.message || 'Image upload failed.');
  // Resized and compressed automatically for fast loading in emails.
  return String(d.secure_url).replace('/image/upload/', '/image/upload/f_auto,q_auto,w_1200/');
}

function ConfirmButton({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" className="btn btn-ghost btn-sm" style={{ color: '#ff6b6b' }}
      onClick={() => { if (armed) { setArmed(false); onConfirm(); } else { setArmed(true); setTimeout(() => setArmed(false), 4000); } }}>
      {armed ? confirm : label}
    </button>
  );
}

function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="admin-row"><h3>{title}</h3><button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>
  );
}

function Preview({ title, summary, body, coverUrl }: { title: string; summary: string; body: string; coverUrl: string | null }) {
  return (
    <article className="nl-article nl-preview">
      <p className="eyebrow">bulls2bear weekly</p>
      {coverUrl && <img src={coverUrl} alt="" className="nl-cover" />}
      <h1>{title || 'Your title'}</h1>
      {summary && <p className="nl-summary">{summary}</p>}
      {/* renderNewsletter escapes everything typed, so this is safe HTML. */}
      <div className="nl-body" dangerouslySetInnerHTML={{ __html: renderNewsletter(body || 'Start writing…') }} />
    </article>
  );
}

function Editor({ letter, canUpload, onClose, onSaved }: { letter?: Letter; canUpload: boolean; onClose: () => void; onSaved: (msg: string) => void }) {
  const [title, setTitle] = useState(letter?.title ?? '');
  const [summary, setSummary] = useState(letter?.summary ?? '');
  const [body, setBody] = useState(letter?.body ?? '');
  const [cover, setCover] = useState(letter?.coverUrl ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState<'write' | 'preview'>('write');
  const area = useRef<HTMLTextAreaElement>(null);
  const canSubmit = !letter || ['DRAFT', 'REJECTED'].includes(letter.status);

  function wrap(before: string, after = '', placeholder = '') {
    const t = area.current;
    if (!t) return;
    const s = t.selectionStart, e = t.selectionEnd;
    const sel = body.slice(s, e) || placeholder;
    const next = body.slice(0, s) + before + sel + after + body.slice(e);
    setBody(next);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(s + before.length, s + before.length + sel.length); });
  }
  function lineStart(prefix: string, placeholder: string) {
    const t = area.current;
    if (!t) return;
    const s = t.selectionStart;
    const startOfLine = body.lastIndexOf('\n', s - 1) + 1;
    const needsGap = startOfLine > 0 && body.slice(0, startOfLine).trim() && !body.slice(0, startOfLine).endsWith('\n\n');
    const insert = `${needsGap ? '\n' : ''}${prefix}${body.slice(startOfLine, t.selectionEnd) || placeholder}`;
    setBody(body.slice(0, startOfLine) + insert + body.slice(t.selectionEnd));
    requestAnimationFrame(() => t.focus());
  }
  async function addImage(file: File | undefined, asCover: boolean) {
    if (!file) return;
    setErr(''); setBusy(asCover ? 'cover' : 'image');
    try {
      const url = await uploadImage(file);
      if (asCover) setCover(url);
      else {
        const t = area.current;
        const at = t ? t.selectionStart : body.length;
        const alt = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 80);
        setBody(`${body.slice(0, at)}\n\n![${alt}](${url})\n\n${body.slice(at)}`.replace(/^\n+/, ''));
      }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }
  async function save(submit: boolean) {
    setErr(''); setBusy(submit ? 'submit' : 'save');
    try {
      const data = { title, summary, body, coverUrl: cover };
      let id = letter?.id;
      if (id) await api(`/api/admin/newsletters/${id}`, 'PATCH', data);
      else id = (await api('/api/admin/newsletters', 'POST', data)).id;
      if (submit) await api(`/api/admin/newsletters/${id}/action`, 'POST', { action: 'submit' });
      onSaved(submit ? 'Saved and sent to the admins for approval.' : 'Saved.');
    } catch (e) { setErr((e as Error).message); setBusy(null); }
  }
  const tool = (label: string, title: string, fn: () => void) => <button type="button" className="btn btn-ghost btn-sm" title={title} onClick={fn}>{label}</button>;

  return (
    <Modal title={letter ? 'Edit newsletter' : 'Write a newsletter'} wide onClose={onClose}>
      <div className="seg" style={{ margin: '4px 0 14px' }}>
        <button type="button" className={view === 'write' ? 'on' : ''} onClick={() => setView('write')}>✍️ Write</button>
        <button type="button" className={view === 'preview' ? 'on' : ''} onClick={() => setView('preview')}>👁 Preview</button>
      </div>
      {view === 'preview' ? <Preview title={title} summary={summary} body={body} coverUrl={cover || null} /> : (
        <div className="form-grid">
          <label className="field">Title (also the email subject)<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} placeholder="e.g. How stop-losses protect a small account" /></label>
          <label className="field">One-line summary (shown under the title and in the newsletter list)<input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} /></label>
          <div className="field">
            <span>Cover image (optional)</span>
            <div className="admin-actions" style={{ alignItems: 'center' }}>
              {cover && <img src={cover} alt="" style={{ width: 120, height: 64, objectFit: 'cover', borderRadius: 10 }} />}
              {canUpload && <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>{busy === 'cover' ? 'Uploading…' : cover ? 'Change' : 'Upload image'}<input type="file" accept="image/*" hidden onChange={(e) => addImage(e.target.files?.[0], true)} /></label>}
              {cover && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCover('')}>Remove</button>}
              {!canUpload && <small className="muted">Image uploads are unavailable (Cloudinary off).</small>}
            </div>
          </div>
          <div className="field">
            <span>Newsletter</span>
            <div className="nl-toolbar">
              {tool('H', 'Heading', () => lineStart('## ', 'Heading'))}
              {tool('B', 'Bold', () => wrap('**', '**', 'bold text'))}
              {tool('I', 'Italic', () => wrap('*', '*', 'italic text'))}
              {tool('• List', 'Bullet list', () => lineStart('- ', 'Point'))}
              {tool('1. List', 'Numbered list', () => lineStart('1. ', 'Step'))}
              {tool('❝ Quote', 'Quote', () => lineStart('> ', 'Quote'))}
              {tool('🔗 Link', 'Link', () => wrap('[', '](https://)', 'link text'))}
              {tool('— Divider', 'Divider', () => setBody(`${body.trimEnd()}\n\n---\n\n`))}
              {canUpload && <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }} title="Insert image">{busy === 'image' ? 'Uploading…' : '🖼 Image'}<input type="file" accept="image/*" hidden onChange={(e) => addImage(e.target.files?.[0], false)} /></label>}
            </div>
            <textarea ref={area} value={body} onChange={(e) => setBody(e.target.value)} rows={18} className="nl-textarea"
              placeholder={'Write here. Leave an empty line between paragraphs.\n\n## What is a stop-loss?\nA stop-loss is an order that **limits your loss**…\n\n- Point one\n- Point two'} />
            <small className="muted">{body.trim() ? `${readMinutes(body)} min read · ` : ''}Use the buttons above, or type ## for a heading, **bold**, - for a list. Education only: no buy/sell calls, and no stock names or prices from the last 30 days (SEBI rule for educators).</small>
          </div>
          {letter?.status === 'REJECTED' && letter.reviewNote && <p className="admin-note note-warning" style={{ margin: 0 }}><span><b>Admin&apos;s note:</b> {letter.reviewNote}</span></p>}
        </div>
      )}
      {err && <p className="err">{err}</p>}
      <div className="admin-actions" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => save(false)}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>
        {canSubmit && <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => save(true)}>{busy === 'submit' ? 'Sending…' : 'Save & send for approval'}</button>}
      </div>
    </Modal>
  );
}

function Review({ letter, me, onClose, onDone }: { letter: Letter; me: Props['me']; onClose: () => void; onDone: (msg: string) => void }) {
  const [email, setEmail] = useState(true);
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'view' | 'reject'>('view');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const own = letter.authorId === me.id && me.role !== 'SUPER_ADMIN';
  async function go(body: unknown) {
    setBusy(true); setErr('');
    try { const d = await api(`/api/admin/newsletters/${letter.id}/action`, 'POST', body); onDone(d.message); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Review: ${letter.title}`} wide onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>Written by {letter.authorName} · sent for approval {when(letter.submittedAt)}</p>
      <div className="nl-review-frame"><Preview {...letter} /></div>
      {own && <p className="admin-note note-warning" style={{ marginTop: 14 }}><span>You wrote this one, so another admin (or the super admin) needs to approve it.</span></p>}
      {!own && mode === 'view' && (
        <div className="admin-card" style={{ marginTop: 14 }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }}>
            <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
            <span>Also email it to all newsletter subscribers</span>
          </label>
          <div className="admin-actions" style={{ marginTop: 14 }}>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => go({ action: 'approve', email })}>{busy ? 'Publishing…' : email ? '✓ Approve, publish & email' : '✓ Approve & publish on site'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setMode('reject')}>Send back for changes</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => go({ action: 'test' })}>Email me a test</button>
          </div>
        </div>
      )}
      {!own && mode === 'reject' && (
        <div className="admin-card" style={{ marginTop: 14 }}>
          <label className="field">What should be changed?<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please add the chart for Bank Nifty and fix the support level." /></label>
          <div className="admin-actions" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" disabled={busy || note.trim().length < 3} onClick={() => go({ action: 'reject', note })}>Send back with note</button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode('view')}>Cancel</button>
          </div>
        </div>
      )}
      {err && <p className="err">{err}</p>}
    </Modal>
  );
}

export default function NewsletterManager({ me, approver, blocked, letters, info }: Props) {
  const router = useRouter();
  const pending = letters.filter((l) => l.status === 'PENDING');
  const [tab, setTab] = useState<'pending' | 'drafts' | 'published' | 'all'>(approver && pending.length ? 'pending' : 'all');
  const [modal, setModal] = useState<{ kind: 'edit'; letter?: Letter } | { kind: 'review'; letter: Letter } | { kind: 'view'; letter: Letter } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendNote, setSendNote] = useState('');
  const stop = useRef(false);
  const queued = letters.filter((l) => l.emailState === 'sending').reduce((a, l) => a + Math.max(0, l.emailTotal - l.emailSent - l.emailFailed), 0);

  const shown = letters.filter((l) =>
    tab === 'pending' ? l.status === 'PENDING'
    : tab === 'drafts' ? ['DRAFT', 'REJECTED'].includes(l.status)
    : tab === 'published' ? ['PUBLISHED', 'UNPUBLISHED'].includes(l.status)
    : true);

  function done(text: string) { setModal(null); setMsg({ ok: true, text }); router.refresh(); }
  async function act(id: string, body: unknown) {
    setMsg(null);
    try { const d = await api(`/api/admin/newsletters/${id}/action`, 'POST', body); setMsg({ ok: true, text: d.message }); router.refresh(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  async function remove(id: string) {
    setMsg(null);
    try { await api(`/api/admin/newsletters/${id}`, 'DELETE'); setMsg({ ok: true, text: 'Newsletter deleted.' }); router.refresh(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  async function sendLoop() {
    setSending(true); stop.current = false; setSendNote('Sending…');
    let total = 0;
    try {
      for (let round = 0; round < 500 && !stop.current; round++) {
        const r = await api('/api/admin/newsletters/send', 'POST');
        total += r.sent;
        setSendNote(`Sent ${total} so far · ${r.remaining} left${r.failed ? ` · ${r.failed} failed in last batch` : ''}`);
        if (r.stopped) { setSendNote(`Sent ${total}. Paused: ${r.stopped}`); break; }
        if (!r.remaining) { setSendNote(`All done. Sent ${total} email${total === 1 ? '' : 's'}.`); break; }
        if (!r.sent && !r.failed) await new Promise((res) => setTimeout(res, 3000));
      }
    } catch (e) { setSendNote((e as Error).message); }
    setSending(false); router.refresh();
  }
  // Admins: keep sending automatically while this page is open.
  useEffect(() => { if (approver && queued > 0 && info.smtp && info.emailsOn && info.left > 0) sendLoop(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (blocked) return <div className="admin-card"><h3>Newsletter writing is paused</h3><p className="muted">The super admin has switched off newsletters for content managers. Please check back later.</p></div>;

  return (
    <>
      <div className="admin-card">
        <div className="admin-row">
          <div>
            <h3>📬 {info.subscribers} subscriber{info.subscribers === 1 ? '' : 's'}</h3>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              {!info.smtp ? 'Email sending is not set up yet (SMTP password missing in Netlify). Approved newsletters go on the website; emails wait until sending is set up.'
                : !info.emailsOn ? 'Newsletter emails are switched off on the control board. Approved newsletters still go on the website.'
                : `${info.left} of ${info.limit} emails left in the last 24 hours. Anything over the limit goes out automatically the next day.`}
            </p>
          </div>
          <div className="admin-actions">
            <Link className="btn btn-ghost btn-sm" href="/newsletter" target="_blank">View on site</Link>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ kind: 'edit' })}>＋ Write newsletter</button>
          </div>
        </div>
        {approver && (queued > 0 || sending || sendNote) && (
          <div style={{ marginTop: 14 }}>
            <div className="admin-row">
              <span><b>Emails:</b> {sendNote || `${queued} waiting to be sent`}</span>
              {sending ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => { stop.current = true; }}>Pause</button>
                : queued > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={sendLoop}>Send now</button>}
            </div>
            {sending && <small className="muted">Keep this tab open while sending. If you close it, the rest go out with the daily run.</small>}
          </div>
        )}
      </div>

      <div className="admin-row" style={{ marginTop: 26 }}>
        <div className="seg">
          <button type="button" className={tab === 'pending' ? 'on' : ''} onClick={() => setTab('pending')}>⏳ Waiting for approval ({pending.length})</button>
          <button type="button" className={tab === 'drafts' ? 'on' : ''} onClick={() => setTab('drafts')}>✍️ Drafts ({letters.filter((l) => ['DRAFT', 'REJECTED'].includes(l.status)).length})</button>
          <button type="button" className={tab === 'published' ? 'on' : ''} onClick={() => setTab('published')}>📰 Published ({letters.filter((l) => ['PUBLISHED', 'UNPUBLISHED'].includes(l.status)).length})</button>
          <button type="button" className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All ({letters.length})</button>
        </div>
      </div>
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} style={{ marginTop: 12 }}>{msg.text}</p>}

      <div className="admin-card">
        {shown.length === 0 && <p className="muted" style={{ margin: 0 }}>{tab === 'pending' ? 'Nothing waiting for approval.' : 'No newsletters here yet. Use “Write newsletter”.'}</p>}
        {shown.map((l, i) => {
          const mine = l.authorId === me.id;
          const editable = approver || (mine && ['DRAFT', 'REJECTED', 'PENDING'].includes(l.status));
          const st = STATUS[l.status] ?? { label: l.status, cls: 'tag-draft' };
          return (
            <div className="admin-ch" key={l.id}>
              <span className="n">{i + 1}</span>
              <div>
                <b>{l.title}</b><span className={`tag ${st.cls}`}>{st.label}</span>
                {l.emailState !== 'none' && <span className="tag tag-src">✉ {l.emailSent}/{l.emailTotal}{l.emailFailed ? ` · ${l.emailFailed} failed` : ''}{l.emailState === 'paused' ? ' · paused' : ''}</span>}
                <br />
                <small>
                  by {l.authorName}
                  {l.status === 'PUBLISHED' || l.status === 'UNPUBLISHED' ? ` · published ${when(l.publishedAt)}${l.reviewedByEmail ? ` · approved by ${l.reviewedByEmail}` : ''}`
                    : l.status === 'PENDING' ? ` · sent for approval ${when(l.submittedAt)}`
                    : ` · edited ${when(l.updatedAt)}`}
                </small>
                {l.status === 'REJECTED' && l.reviewNote && <><br /><small style={{ color: 'var(--gold)' }}>Admin&apos;s note: {l.reviewNote}</small></>}
              </div>
              <div className="admin-actions">
                {approver && l.status === 'PENDING' && <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ kind: 'review', letter: l })}>Review</button>}
                {l.status === 'PUBLISHED' ? <Link className="btn btn-ghost btn-sm" href={`/newsletter/${l.slug}`} target="_blank">View</Link>
                  : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'view', letter: l })}>Preview</button>}
                {editable && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'edit', letter: l })}>Edit</button>}
                {mine && ['DRAFT', 'REJECTED'].includes(l.status) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(l.id, { action: 'submit' })}>Send for approval</button>}
                {approver && l.status === 'PUBLISHED' && l.emailState === 'none' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(l.id, { action: 'email' })}>Email subscribers</button>}
                {approver && l.emailFailed > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(l.id, { action: 'retry' })}>Retry failed</button>}
                {approver && l.status === 'PUBLISHED' && <ConfirmButton label="Take off site" confirm="Click again to confirm" onConfirm={() => act(l.id, { action: 'unpublish' })} />}
                {approver && l.status === 'UNPUBLISHED' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(l.id, { action: 'republish' })}>Put back on site</button>}
                {(approver || (mine && ['DRAFT', 'REJECTED'].includes(l.status))) && <ConfirmButton label="Delete" confirm="Click again to delete" onConfirm={() => remove(l.id)} />}
              </div>
            </div>
          );
        })}
      </div>

      {!approver && <p className="muted" style={{ fontSize: 13.5, marginTop: 14 }}>Newsletters go on the website and out by email only after an admin approves them. You&apos;ll get a notice here when yours is approved or needs changes.</p>}

      {modal?.kind === 'edit' && <Editor letter={modal.letter} canUpload={info.cloudinary} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'review' && <Review letter={modal.letter} me={me} onClose={() => setModal(null)} onDone={done} />}
      {modal?.kind === 'view' && <Modal title="Preview" wide onClose={() => setModal(null)}><div className="nl-review-frame"><Preview {...modal.letter} /></div></Modal>}
    </>
  );
}
