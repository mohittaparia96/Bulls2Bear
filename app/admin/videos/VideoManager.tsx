'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type Chapter = { id: string; slug: string; title: string; summary: string; durationSec: number; isFree: boolean; videoSource: string; videoId: string; sortOrder: number };
type Course = {
  id: string; slug: string; title: string; subtitle: string; category: string; level: string; description: string; outcomes: string[];
  price: number; mrp: number; accent: string; icon: string; instructor: string; published: boolean; students: number; chapters: Chapter[];
};
type Short = { id: string; slug: string; title: string; category: string; durationSec: number; emoji: string; accent: string; courseSlug: string | null; published: boolean; videoSource: string; videoId: string };
type Usage = { percent: number; label: string; at?: number } | null;
type Props = {
  perms: { courses: boolean; pricing: boolean; remove: boolean };
  blocked: boolean;
  cloudinary: { ready: boolean; on: boolean; maxMb: number };
  usage: Usage;
  courses: Course[];
  shorts: Short[];
};
type Source = { type: 'cloudinary'; publicId: string } | { type: 'youtube'; url: string };

const SRC_LABEL: Record<string, string> = { cloudinary: 'Uploaded', youtube: 'YouTube', site: 'Original' };
const ACCENTS = ['green', 'lime', 'gold', 'cyan', 'violet', 'pink'];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const parseDur = (v: string) => {
  const m = v.trim().match(/^(\d+)(?::(\d{1,2}))?$/);
  if (!m) return null;
  return m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]) * 60;
};

async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}

/** Uploads a file straight from the browser to Cloudinary with a server-issued signature. */
async function uploadToCloudinary(file: File, onProgress: (p: number) => void): Promise<{ publicId: string; duration: number; warn?: string | null }> {
  const sig = await api('/api/admin/upload', 'POST');
  if (file.size > sig.maxMb * 1024 * 1024) throw new Error(`This file is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${sig.maxMb} MB per video. Compress it, or upload it to YouTube as unlisted and use the YouTube link option.`);
  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', sig.apiKey);
  fd.append('timestamp', String(sig.timestamp));
  fd.append('folder', sig.folder);
  fd.append('signature', sig.signature);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      try {
        const d = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && d.public_id) resolve({ publicId: d.public_id, duration: Math.round(d.duration || 0), warn: sig.warn });
        else reject(new Error(d.error?.message || `Upload failed (${xhr.status})`));
      } catch { reject(new Error(`Upload failed (${xhr.status})`)); }
    };
    xhr.onerror = () => reject(new Error('Upload failed: network error. Check your connection and try again.'));
    xhr.send(fd);
  });
}

/** Two-click confirm without browser pop-ups. */
function ConfirmButton({ label, confirm, onConfirm, danger }: { label: string; confirm: string; onConfirm: () => void; danger?: boolean }) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" className="btn btn-ghost btn-sm" style={armed || danger ? { color: '#ff6b6b' } : undefined}
      onClick={() => { if (armed) { setArmed(false); onConfirm(); } else { setArmed(true); setTimeout(() => setArmed(false), 4000); } }}>
      {armed ? confirm : label}
    </button>
  );
}

function SourcePicker({ cloudinary, optional, onReady, onDuration }: {
  cloudinary: Props['cloudinary']; optional?: boolean; onReady: (s: Source | null) => void; onDuration?: (sec: number) => void;
}) {
  const canUpload = cloudinary.ready && cloudinary.on;
  const [mode, setMode] = useState<'keep' | 'upload' | 'youtube'>(optional ? 'keep' : canUpload ? 'upload' : 'youtube');
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  async function pick(file: File | undefined) {
    if (!file) return;
    setErr(''); setDone(''); setPct(0); onReady(null);
    try {
      const r = await uploadToCloudinary(file, setPct);
      onReady({ type: 'cloudinary', publicId: r.publicId });
      if (r.duration && onDuration) onDuration(r.duration);
      setDone(`Uploaded ✓ ${file.name}${r.warn ? ` · ${r.warn}` : ''}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setPct(null); }
  }

  return (
    <div className="field" style={{ gap: 10 }}>
      <span>Video</span>
      <div className="seg">
        {optional && <button type="button" className={mode === 'keep' ? 'on' : ''} onClick={() => { setMode('keep'); onReady(null); }}>Keep current</button>}
        <button type="button" className={mode === 'upload' ? 'on' : ''} disabled={!canUpload} title={canUpload ? '' : 'Cloudinary uploads are not available'} onClick={() => { setMode('upload'); onReady(null); }}>Upload file</button>
        <button type="button" className={mode === 'youtube' ? 'on' : ''} onClick={() => { setMode('youtube'); onReady(null); }}>YouTube link</button>
      </div>
      {mode === 'upload' && (
        <>
          <input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" onChange={(e) => pick(e.target.files?.[0])} disabled={pct !== null} />
          <small className="muted">MP4 recommended · up to {cloudinary.maxMb} MB per video on the free plan. For longer videos use a YouTube link.</small>
          {pct !== null && <div><div className="progress"><span style={{ width: `${pct}%` }} /></div><small className="muted">Uploading… {pct}% (keep this tab open)</small></div>}
        </>
      )}
      {mode === 'youtube' && (
        <>
          <input placeholder="https://youtu.be/… or https://www.youtube.com/watch?v=…" onChange={(e) => onReady(e.target.value.trim() ? { type: 'youtube', url: e.target.value.trim() } : null)} />
          <small className="muted">Upload to YouTube as <b>Unlisted</b> first, then paste the link here.</small>
        </>
      )}
      {!canUpload && mode !== 'keep' && <small className="muted">{cloudinary.ready ? 'Cloudinary uploads are switched off on the control board.' : 'Cloudinary is not connected yet.'}</small>}
      {done && <span className="okmsg">{done}</span>}
      {err && <span className="err">{err}</span>}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="admin-row"><h3>{title}</h3><button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>
  );
}

function CourseForm({ course, onDone, onClose }: { course?: Course; onDone: () => void; onClose: () => void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      title: String(f.get('title')), subtitle: String(f.get('subtitle')), category: String(f.get('category')), level: String(f.get('level')),
      description: String(f.get('description')),
      outcomes: String(f.get('outcomes')).split('\n').map((s) => s.trim()).filter(Boolean),
      price: Number(f.get('price')), mrp: Number(f.get('mrp') || f.get('price')), accent: String(f.get('accent')), icon: String(f.get('icon') || '◈'),
      instructor: String(f.get('instructor') || 'bulls2bear Faculty'), published: f.get('published') === 'on',
    };
    setBusy(true); setErr('');
    try {
      await (course ? api(`/api/admin/courses/${course.id}`, 'PATCH', body) : api('/api/admin/courses', 'POST', body));
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title={course ? `Edit course: ${course.title}` : 'New course'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field">Title<input name="title" required minLength={3} defaultValue={course?.title} /></label>
        <label className="field">One-line subtitle<input name="subtitle" defaultValue={course?.subtitle} /></label>
        <div className="form-row">
          <label className="field">Category<input name="category" required defaultValue={course?.category ?? 'Foundation'} /></label>
          <label className="field">Level<input name="level" required defaultValue={course?.level ?? 'Beginner'} /></label>
        </div>
        <div className="form-row">
          <label className="field">Price (₹)<input name="price" type="number" min={0} step={1} required defaultValue={course?.price ?? 999} /></label>
          <label className="field">MRP (₹, shown struck out)<input name="mrp" type="number" min={0} step={1} defaultValue={course?.mrp ?? 1999} /></label>
        </div>
        <label className="field">Description<textarea name="description" rows={4} defaultValue={course?.description} /></label>
        <label className="field">What students will learn (one per line)<textarea name="outcomes" rows={4} defaultValue={course?.outcomes.join('\n')} /></label>
        <div className="form-row">
          <label className="field">Colour<select name="accent" defaultValue={course?.accent ?? 'green'}>{ACCENTS.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="field">Icon (emoji)<input name="icon" maxLength={8} defaultValue={course?.icon ?? '📈'} /></label>
        </div>
        <label className="field">Instructor<input name="instructor" defaultValue={course?.instructor ?? 'bulls2bear Faculty'} /></label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" name="published" defaultChecked={course?.published ?? false} /> Published (visible on the website)</label>
        {err && <p className="err">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : course ? 'Save changes' : 'Create course'}</button>
      </form>
    </Modal>
  );
}

function ChapterForm({ course, chapter, perms, cloudinary, onDone, onClose }: {
  course: Course; chapter?: Chapter; perms: Props['perms']; cloudinary: Props['cloudinary']; onDone: () => void; onClose: () => void;
}) {
  const [source, setSource] = useState<Source | null>(null);
  const [dur, setDur] = useState(chapter ? fmt(chapter.durationSec) : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const durationSec = dur ? parseDur(dur) : 0;
    if (durationSec === null) { setErr('Duration should look like 12:30 (minutes:seconds).'); return; }
    if (!chapter && !source) { setErr('Add the video: upload a file or paste a YouTube link.'); return; }
    const body: Record<string, unknown> = { title: String(f.get('title')), summary: String(f.get('summary')), durationSec };
    if (perms.pricing) body.isFree = f.get('isFree') === 'on';
    if (source) body.source = source;
    setBusy(true); setErr('');
    try {
      await (chapter ? api(`/api/admin/chapters/${chapter.id}`, 'PATCH', body) : api('/api/admin/chapters', 'POST', { ...body, courseId: course.id }));
      if (source?.type === 'cloudinary') fetch('/api/admin/storage', { method: 'POST' }).catch(() => {});
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title={chapter ? `Edit video: ${chapter.title}` : `Add video to ${course.title}`} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field">Video title<input name="title" required minLength={2} defaultValue={chapter?.title} /></label>
        <label className="field">Short description<textarea name="summary" rows={3} defaultValue={chapter?.summary} /></label>
        <SourcePicker cloudinary={cloudinary} optional={!!chapter} onReady={setSource} onDuration={(s) => setDur(fmt(s))} />
        <label className="field">Duration (minutes:seconds)<input value={dur} onChange={(e) => setDur(e.target.value)} placeholder="12:30" /></label>
        {perms.pricing
          ? <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" name="isFree" defaultChecked={chapter?.isFree ?? false} /> Free preview (anyone can watch). Unticked = paid, only buyers can watch.</label>
          : <p className="muted" style={{ fontSize: 13.5 }}>{chapter ? (chapter.isFree ? 'This video is free.' : 'This video is paid.') : 'New videos start as paid.'} Only an admin can change free/paid.</p>}
        {err && <p className="err">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : chapter ? 'Save changes' : 'Add video'}</button>
      </form>
    </Modal>
  );
}

function ShortForm({ short, courses, cloudinary, onDone, onClose }: { short?: Short; courses: Course[]; cloudinary: Props['cloudinary']; onDone: () => void; onClose: () => void }) {
  const [source, setSource] = useState<Source | null>(null);
  const [dur, setDur] = useState(short ? String(short.durationSec) : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!short && !source) { setErr('Add the video: upload a file or paste a YouTube link.'); return; }
    const body: Record<string, unknown> = {
      title: String(f.get('title')), category: String(f.get('category')), durationSec: Number(dur) || 0,
      emoji: String(f.get('emoji') || '⚡'), accent: String(f.get('accent')), courseSlug: String(f.get('courseSlug')) || null, published: f.get('published') === 'on',
    };
    if (source) body.source = source;
    setBusy(true); setErr('');
    try {
      await (short ? api(`/api/admin/shorts/${short.id}`, 'PATCH', body) : api('/api/admin/shorts', 'POST', body));
      if (source?.type === 'cloudinary') fetch('/api/admin/storage', { method: 'POST' }).catch(() => {});
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title={short ? `Edit short: ${short.title}` : 'Post a new short'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field">Title<input name="title" required minLength={2} defaultValue={short?.title} /></label>
        <div className="form-row">
          <label className="field">Category<input name="category" required defaultValue={short?.category ?? 'Basics'} /></label>
          <label className="field">Length (seconds)<input value={dur} onChange={(e) => setDur(e.target.value)} type="number" min={1} max={180} required /></label>
        </div>
        <SourcePicker cloudinary={cloudinary} optional={!!short} onReady={setSource} onDuration={(s) => setDur(String(s))} />
        <div className="form-row">
          <label className="field">Emoji<input name="emoji" maxLength={8} defaultValue={short?.emoji ?? '⚡'} /></label>
          <label className="field">Colour<select name="accent" defaultValue={short?.accent ?? 'green'}>{ACCENTS.map((a) => <option key={a}>{a}</option>)}</select></label>
        </div>
        <label className="field">Related course (optional)
          <select name="courseSlug" defaultValue={short?.courseSlug ?? ''}><option value="">None</option>{courses.map((c) => <option key={c.id} value={c.slug}>{c.title}</option>)}</select>
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" name="published" defaultChecked={short?.published ?? true} /> Published (visible on the Shorts page)</label>
        <p className="muted" style={{ fontSize: 13.5 }}>Shorts are always free to watch. Vertical 9:16 videos look best.</p>
        {err && <p className="err">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : short ? 'Save changes' : 'Post short'}</button>
      </form>
    </Modal>
  );
}

export default function VideoManager({ perms, blocked, cloudinary, usage, courses, shorts }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<'courses' | 'shorts'>('courses');
  const [modal, setModal] = useState<
    | { kind: 'course'; course?: Course }
    | { kind: 'chapter'; course: Course; chapter?: Chapter }
    | { kind: 'short'; short?: Short }
    | null
  >(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [u, setU] = useState(usage);
  const [open, setOpen] = useState<string | null>(courses[0]?.id ?? null);

  const done = (text: string) => { setModal(null); setMsg({ ok: true, text }); router.refresh(); };
  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); router.refresh(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  async function move(course: Course, i: number, dir: -1 | 1) {
    const a = course.chapters[i], b = course.chapters[i + dir];
    if (!a || !b) return;
    await act(async () => {
      await api(`/api/admin/chapters/${a.id}`, 'PATCH', { sortOrder: b.sortOrder === a.sortOrder ? a.sortOrder + dir : b.sortOrder });
      await api(`/api/admin/chapters/${b.id}`, 'PATCH', { sortOrder: a.sortOrder });
    }, 'Order updated.');
  }

  if (blocked) return <div className="admin-card"><h3>Uploads are paused</h3><p className="muted">The super admin has switched off uploads for content managers. Please check back later.</p></div>;

  return (
    <>
      <div className="admin-card">
        <div className="admin-row">
          <div>
            <h3>Cloudinary storage</h3>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              {!cloudinary.ready ? 'Not connected yet: uploads are unavailable, YouTube links still work.'
                : !cloudinary.on ? 'Uploads are switched off on the control board. YouTube links still work.'
                : u ? `${u.label}${u.at ? ` · checked ${new Date(u.at).toLocaleString('en-IN')}` : ''}` : 'Usage not checked yet.'}
            </p>
          </div>
          {cloudinary.ready && <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { try { const d = await api('/api/admin/storage', 'POST'); if (d.usage) setU({ ...d.usage, at: Date.now() }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } }}>Check now</button>}
        </div>
        {cloudinary.ready && u && <div style={{ marginTop: 12 }}><div className="progress"><span style={{ width: `${Math.min(100, u.percent)}%`, background: u.percent >= 90 ? '#ff6b6b' : undefined }} /></div><small className="muted">{u.percent.toFixed(1)}% used · admins are alerted by email at 90%</small></div>}
      </div>

      <div className="admin-row" style={{ marginTop: 26 }}>
        <div className="seg">
          <button type="button" className={tab === 'courses' ? 'on' : ''} onClick={() => setTab('courses')}>🎓 Courses ({courses.length})</button>
          <button type="button" className={tab === 'shorts' ? 'on' : ''} onClick={() => setTab('shorts')}>⚡ Shorts ({shorts.length})</button>
        </div>
        {tab === 'courses' && perms.courses && <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ kind: 'course' })}>＋ New course</button>}
        {tab === 'shorts' && <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ kind: 'short' })}>＋ Post a short</button>}
      </div>
      {msg && <p className={msg.ok ? 'okmsg' : 'err'} style={{ marginTop: 12 }}>{msg.text}</p>}

      {tab === 'courses' && courses.map((c) => (
        <div className="admin-card" key={c.id}>
          <div className="admin-row">
            <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} style={{ all: 'unset', cursor: 'pointer' }}>
              <h3>{c.icon} {c.title}<span className={`tag ${c.published ? 'tag-free' : 'tag-draft'}`}>{c.published ? 'Published' : 'Draft'}</span></h3>
              <small className="muted">₹{c.price.toLocaleString('en-IN')} (MRP ₹{c.mrp.toLocaleString('en-IN')}) · {c.chapters.length} videos · {c.chapters.filter((x) => x.isFree).length} free · {c.students} students {open === c.id ? '▴' : '▾'}</small>
            </button>
            <div className="admin-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ kind: 'chapter', course: c })}>＋ Add video</button>
              {perms.courses && <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'course', course: c })}>Edit course & price</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(() => api(`/api/admin/courses/${c.id}`, 'PATCH', { published: !c.published }), c.published ? 'Course unpublished.' : 'Course published.')}>{c.published ? 'Unpublish' : 'Publish'}</button>
                <ConfirmButton label="Delete" confirm="Click again to delete" danger onConfirm={() => act(() => api(`/api/admin/courses/${c.id}`, 'DELETE'), 'Course deleted.')} />
              </>}
            </div>
          </div>
          {open === c.id && (
            <div style={{ marginTop: 14 }}>
              {c.chapters.length === 0 && <p className="muted">No videos yet. Use “Add video”.</p>}
              {c.chapters.map((ch, i) => (
                <div className="admin-ch" key={ch.id}>
                  <span className="n">{i + 1}</span>
                  <div>
                    <b>{ch.title}</b>
                    <span className={`tag ${ch.isFree ? 'tag-free' : 'tag-paid'}`}>{ch.isFree ? 'Free' : 'Paid'}</span>
                    <span className="tag tag-src">{SRC_LABEL[ch.videoSource] ?? ch.videoSource}</span><br />
                    <small>{fmt(ch.durationSec)} · {ch.summary.slice(0, 110)}{ch.summary.length > 110 ? '…' : ''}</small>
                  </div>
                  <div className="admin-actions">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(c, i, -1)} title="Move up">↑</button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={i === c.chapters.length - 1} onClick={() => move(c, i, 1)} title="Move down">↓</button>
                    <Link className="btn btn-ghost btn-sm" href={`/learn/${c.slug}/${ch.slug}`} target="_blank">Preview</Link>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'chapter', course: c, chapter: ch })}>Edit / re-upload</button>
                    {perms.pricing && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(() => api(`/api/admin/chapters/${ch.id}`, 'PATCH', { isFree: !ch.isFree }), ch.isFree ? 'Video is now paid.' : 'Video is now free.')}>{ch.isFree ? 'Make paid' : 'Make free'}</button>}
                    {perms.remove && <ConfirmButton label="Delete" confirm="Click again to delete" onConfirm={() => act(() => api(`/api/admin/chapters/${ch.id}`, 'DELETE'), 'Video deleted.')} />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {tab === 'shorts' && (
        <div className="admin-card">
          {shorts.length === 0 && <p className="muted">No shorts yet.</p>}
          {shorts.map((s, i) => (
            <div className="admin-ch" key={s.id}>
              <span className="n">{i + 1}</span>
              <div>
                <b>{s.emoji} {s.title}</b>
                <span className={`tag ${s.published ? 'tag-free' : 'tag-draft'}`}>{s.published ? 'Live' : 'Hidden'}</span>
                <span className="tag tag-src">{SRC_LABEL[s.videoSource] ?? s.videoSource}</span><br />
                <small>{s.durationSec}s · {s.category}</small>
              </div>
              <div className="admin-actions">
                <Link className="btn btn-ghost btn-sm" href={`/shorts?play=${s.slug}`} target="_blank">Preview</Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'short', short: s })}>Edit / re-upload</button>
                {perms.remove && <ConfirmButton label="Delete" confirm="Click again to delete" onConfirm={() => act(() => api(`/api/admin/shorts/${s.id}`, 'DELETE'), 'Short deleted.')} />}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal?.kind === 'course' && <CourseForm course={modal.course} onClose={() => setModal(null)} onDone={() => done(modal.course ? 'Course saved.' : 'Course created as a draft. Add videos, then publish it.')} />}
      {modal?.kind === 'chapter' && <ChapterForm course={modal.course} chapter={modal.chapter} perms={perms} cloudinary={cloudinary} onClose={() => setModal(null)} onDone={() => done(modal.chapter ? 'Video saved.' : 'Video added.')} />}
      {modal?.kind === 'short' && <ShortForm short={modal.short} courses={courses} cloudinary={cloudinary} onClose={() => setModal(null)} onDone={() => done(modal.short ? 'Short saved.' : 'Short posted.')} />}
    </>
  );
}
