import { NextRequest } from 'next/server';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { sendNewsletterBatch } from '@/lib/newsletter';

/** Sends the next batch of queued newsletter emails. The admin page calls this repeatedly while open. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'newsletter.approve');
  if (g.res) return g.res;
  return json(await sendNewsletterBatch({ timeBudgetMs: 7000 }));
}
