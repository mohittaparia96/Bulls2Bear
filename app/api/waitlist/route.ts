import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { badOrigin, json, rateLimited } from '@/lib/security';

const schema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email.').max(254),
  courseId: z.string().max(40).optional(),
  newsletter: z.boolean().optional(),
  utm: z.object({ source: z.string().max(60).optional() }).partial().optional(),
});

/** Saves interest in a course while online payments are not open yet. */
export async function POST(req: NextRequest) {
  const blocked = badOrigin(req) || (await rateLimited(req, 'waitlist', 8));
  if (blocked) return blocked;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Please check your details.' }, 400);
  const { email, courseId, newsletter, utm } = p.data;
  const course = courseId ? await prisma.course.findFirst({ where: { id: courseId, published: true }, select: { id: true } }) : null;
  const source = utm?.source?.replace(/[^a-z0-9._ -]/gi, '').slice(0, 60) || null;
  const existing = await prisma.waitlistEntry.findFirst({ where: { email, courseId: course?.id ?? null } });
  if (!existing) await prisma.waitlistEntry.create({ data: { email, courseId: course?.id ?? null, source } });
  if (newsletter) await prisma.newsletterSubscriber.upsert({ where: { email }, update: { unsubscribedAt: null }, create: { email } });
  return json({ ok: true, message: "You're on the waitlist. We'll email you as soon as enrolment opens." }, 201);
}
