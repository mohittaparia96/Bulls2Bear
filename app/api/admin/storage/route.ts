import { NextRequest } from 'next/server';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { checkStorage } from '@/lib/cloudinary';

/** Re-checks Cloudinary usage now (called after each upload) and alerts admins when it crosses the threshold. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'videos.view');
  if (g.res) return g.res;
  return json({ usage: await checkStorage(0) });
}
