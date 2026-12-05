import { NextRequest } from 'next/server';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { flag } from '@/lib/settings';
import { cloudinaryReady, uploadSignature, usage } from '@/lib/cloudinary';

/** One-time signature so the browser can upload a newsletter image straight to Cloudinary. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'newsletter.write');
  if (g.res) return g.res;
  if (!cloudinaryReady()) return json({ error: 'Cloudinary is not connected, so images cannot be uploaded.' }, 503);
  if (!(await flag('uploads.cloudinary'))) return json({ error: 'Cloudinary uploads are switched off on the control board.' }, 403);
  const u = await usage();
  if (u && u.percent >= 99.5) return json({ error: `Cloudinary storage is full (${u.percent.toFixed(1)}% used).` }, 507);
  return json({ ...uploadSignature(), maxMb: 10 });
}
