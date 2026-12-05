import 'server-only';
import crypto from 'node:crypto';
import { getRaw, setRaw, num } from './settings';
import { notifyAdmins } from './notify';

const env = () => ({
  cloud: process.env.CLOUDINARY_CLOUD_NAME || '',
  key: process.env.CLOUDINARY_API_KEY || '',
  secret: process.env.CLOUDINARY_API_SECRET || '',
});
export const cloudinaryReady = () => { const e = env(); return Boolean(e.cloud && e.key && e.secret); };
export const UPLOAD_FOLDER = 'bulls2bear';
/** Largest single video the free plan accepts. */
export const MAX_UPLOAD_MB = Number(process.env.CLOUDINARY_MAX_MB || 100);

const sign = (params: Record<string, string | number>) => {
  const str = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(str + env().secret).digest('hex');
};

/** Signature for a direct browser → Cloudinary upload. The file never passes through our server. */
export function uploadSignature() {
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: UPLOAD_FOLDER, timestamp };
  return { cloudName: e.cloud, apiKey: e.key, timestamp, folder: UPLOAD_FOLDER, signature: sign(params), maxMb: MAX_UPLOAD_MB };
}

/** Server-side upload of a file already on the server (used once to move the original videos). */
export async function uploadBuffer(data: Buffer, filename: string): Promise<{ publicId: string; duration: number }> {
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array(data)], { type: 'video/mp4' }), filename);
  fd.append('api_key', e.key);
  fd.append('timestamp', String(timestamp));
  fd.append('folder', UPLOAD_FOLDER);
  fd.append('signature', sign({ folder: UPLOAD_FOLDER, timestamp }));
  const r = await fetch(`https://api.cloudinary.com/v1_1/${e.cloud}/video/upload`, { method: 'POST', body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.public_id) throw new Error(d.error?.message || `Cloudinary upload failed (${r.status})`);
  return { publicId: d.public_id, duration: Math.round(d.duration || 0) };
}

/** Deletes a replaced or removed video so it stops using storage. Best effort. */
export async function destroyVideo(publicId: string) {
  if (!cloudinaryReady() || !publicId) return;
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: e.key, signature: sign({ public_id: publicId, timestamp }), invalidate: 'true' });
  try {
    await fetch(`https://api.cloudinary.com/v1_1/${e.cloud}/video/destroy`, { method: 'POST', body });
  } catch (err) {
    console.error('[cloudinary] destroy failed', err);
  }
}

export type Usage = { percent: number; label: string; plan: string };

/** Current plan usage. Free plans are measured in "credits" (storage + bandwidth + transformations). */
export async function usage(): Promise<Usage | null> {
  if (!cloudinaryReady()) return null;
  const e = env();
  try {
    const r = await fetch(`https://api.cloudinary.com/v1_1/${e.cloud}/usage`, {
      headers: { Authorization: `Basic ${Buffer.from(`${e.key}:${e.secret}`).toString('base64')}` }, cache: 'no-store',
    });
    if (!r.ok) return null;
    const d = await r.json();
    const gb = (b: number) => `${(b / 1e9).toFixed(2)} GB`;
    if (d.credits?.limit) {
      return { percent: Number(d.credits.used_percent ?? (d.credits.usage / d.credits.limit) * 100), plan: d.plan ?? 'Free',
        label: `${Number(d.credits.usage).toFixed(2)} of ${d.credits.limit} credits used this month (storage ${gb(d.storage?.usage ?? 0)})` };
    }
    if (d.storage?.limit) {
      return { percent: Number(d.storage.used_percent ?? (d.storage.usage / d.storage.limit) * 100), plan: d.plan ?? '',
        label: `${gb(d.storage.usage)} of ${gb(d.storage.limit)} storage used` };
    }
    return null;
  } catch (err) {
    console.error('[cloudinary] usage failed', err);
    return null;
  }
}

/**
 * Checks usage and, when it reaches the alert threshold (default 90%), notifies every admin and super admin
 * in the console and by email. At most one alert a day. `minGapHours` throttles routine checks.
 */
export async function checkStorage(minGapHours = 6): Promise<Usage | null> {
  if (!cloudinaryReady()) return null;
  const last = Number(await getRaw('cloudinary.lastCheck'));
  if (minGapHours > 0 && Number.isFinite(last) && Date.now() - last < minGapHours * 3600e3) return null;
  await setRaw('cloudinary.lastCheck', String(Date.now()));
  const u = await usage();
  if (!u) return null;
  await setRaw('cloudinary.lastUsage', JSON.stringify({ ...u, at: Date.now() }));
  const threshold = await num('storage.alertPercent');
  if (u.percent >= threshold) {
    const lastAlert = Number(await getRaw('cloudinary.lastAlert'));
    if (!Number.isFinite(lastAlert) || Date.now() - lastAlert > 24 * 3600e3) {
      await setRaw('cloudinary.lastAlert', String(Date.now()));
      const left = Math.max(0, 100 - u.percent).toFixed(1);
      await notifyAdmins(u.percent >= 98 ? 'danger' : 'warning', `Cloudinary video storage is ${u.percent.toFixed(1)}% used`,
        `Only ${left}% is left (${u.label}). Delete old videos, use YouTube links for long videos, or upgrade the Cloudinary plan. You can switch off Cloudinary uploads on the control board.`);
    }
  }
  return u;
}

/** Last stored usage, for showing without calling Cloudinary on every page view. */
export async function lastUsage(): Promise<(Usage & { at: number }) | null> {
  const raw = await getRaw('cloudinary.lastUsage');
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

