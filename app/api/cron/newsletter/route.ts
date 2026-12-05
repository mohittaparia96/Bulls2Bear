import { NextRequest } from 'next/server';
import { sendNewsletterBatch } from '@/lib/newsletter';

/** Daily job: sends newsletter emails left over from earlier days (daily email limit), called with CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!secret || given !== secret) return new Response('Forbidden', { status: 403 });
  return Response.json(await sendNewsletterBatch({ timeBudgetMs: 8000, max: 60 }));
}
