import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { badOrigin, json, rateLimited } from '@/lib/security';
import { flag } from '@/lib/settings';

export async function POST(req: NextRequest) {
  const blocked = badOrigin(req) || (await rateLimited(req, 'newsletter', 5));
  if (blocked) return blocked;
  if (!(await flag('forms.newsletter'))) return json({ error: 'Newsletter sign-up is closed right now. Please email info@bulls2bear.com.' }, 503);
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: 'Please enter a valid email.' }, 400);
  // Signing up again after unsubscribing turns emails back on.
  await prisma.newsletterSubscriber.upsert({ where: { email: p.data.email }, update: { unsubscribedAt: null }, create: { email: p.data.email } });
  return json({ message: "Subscribed! Weekly market lessons, straight to your inbox." }, 201);
}
