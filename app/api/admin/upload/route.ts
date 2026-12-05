import { NextRequest } from 'next/server';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { flag } from '@/lib/settings';
import { cloudinaryReady, uploadSignature, usage } from '@/lib/cloudinary';
import { num } from '@/lib/settings';

/**
 * Gives the browser a one-time signature to upload a video straight to Cloudinary.
 * Refuses when uploads are switched off or storage is already full.
 */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'videos.upload');
  if (g.res) return g.res;
  if (!cloudinaryReady()) return json({ error: 'Cloudinary is not connected yet. Use a YouTube link for now.' }, 503);
  if (!(await flag('uploads.cloudinary'))) return json({ error: 'Cloudinary uploads are switched off on the control board. Use a YouTube link.' }, 403);
  const u = await usage();
  if (u && u.percent >= 99.5) return json({ error: `Cloudinary storage is full (${u.percent.toFixed(1)}% used). Delete old videos or use a YouTube link.` }, 507);
  return json({ ...uploadSignature(), warn: u && u.percent >= (await num('storage.alertPercent')) ? `Storage is ${u.percent.toFixed(1)}% used.` : null });
}
