import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { json, rateLimited } from '@/lib/security';

/**
 * Unsubscribe with the personal key from the email. Handles the "Unsubscribe" button on our page and the
 * one-click button Gmail/Outlook show (they POST here directly). Never reveals whether a key exists.
 */
export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, 'unsubscribe', 20);
  if (limited) return limited;
  let token = req.nextUrl.searchParams.get('t') ?? '';
  if (!token && req.headers.get('content-type')?.includes('application/json')) {
    token = String((await req.json().catch(() => ({}))).t ?? '');
  }
  token = token.trim().slice(0, 100);
  if (token) {
    await prisma.newsletterSubscriber.updateMany({ where: { token, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } });
    await prisma.newsletterDelivery.updateMany({
      where: { status: 'queued', email: { in: (await prisma.newsletterSubscriber.findMany({ where: { token }, select: { email: true } })).map((s) => s.email) } },
      data: { status: 'skipped', error: 'Unsubscribed' },
    });
  }
  return json({ ok: true, message: 'You are unsubscribed. You will not get any more newsletters.' });
}
