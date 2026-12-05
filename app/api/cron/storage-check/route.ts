import { NextRequest } from 'next/server';
import { checkStorage } from '@/lib/cloudinary';

/** Daily storage check, called by the Netlify scheduled function (or any cron) with CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!secret || given !== secret) return new Response('Forbidden', { status: 403 });
  const u = await checkStorage(0);
  return Response.json({ ok: true, usage: u });
}
