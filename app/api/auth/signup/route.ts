import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createSession, hashPassword } from '@/lib/auth';
import { badOrigin, json, rateLimited } from '@/lib/security';
import { sendMail, emailLayout, escapeHtml } from '@/lib/mail';
import { flag } from '@/lib/settings';
import { config } from '@/lib/config';

const welcomeEmail = (name: string) => emailLayout(`Welcome, ${escapeHtml(name)}!`, `
  <p style="color:#d1d5db;line-height:1.6">Your bulls2bear account is ready. Three good first steps:</p>
  <ol style="color:#d1d5db;line-height:1.8">
    <li><a href="${config.appUrl}/courses?price=free" style="color:#2fd897">Start the free Market Basics course</a> (about 35 minutes).</li>
    <li><a href="${config.appUrl}/shorts" style="color:#2fd897">Watch a 60-second short</a> on any topic.</li>
    <li><a href="${config.appUrl}/academy" style="color:#2fd897">Pick a learning path</a>: Beginner, Intermediate or Advanced.</li>
  </ol>
  <p style="color:#9ca3af;font-size:13px">bulls2bear is education only: no stock tips or investment advice. Questions? Just reply to this email.</p>`);

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email').max(254),
  phone: z.string().trim().regex(/^[0-9+\-\s]{0,16}$/, 'Invalid phone number').optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128)
    .regex(/[A-Za-z]/, 'Password needs a letter').regex(/[0-9]/, 'Password needs a number'),
  newsletter: z.literal('yes').optional(),
  adult: z.literal('yes', { errorMap: () => ({ message: 'You must be 18 or older to create an account.' }) }),
  source: z.string().trim().max(60).regex(/^[a-z0-9._ -]*$/i).optional(),
});

export async function POST(req: NextRequest) {
  const blocked = badOrigin(req) || (await rateLimited(req, 'signup', 5));
  if (blocked) return blocked;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!(await flag('auth.signups'))) return json({ error: 'New sign-ups are paused right now. Please try again later.' }, 503);
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? 'Invalid details' }, 400);
  const { name, email, phone, password, newsletter, source } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return json({ error: 'An account with this email already exists. Please log in.' }, 409);

  const user = await prisma.user.create({ data: { name, email, phone: phone || null, passwordHash: await hashPassword(password), signupSource: source || null } });
  if (newsletter === 'yes') {
    await prisma.newsletterSubscriber.upsert({ where: { email }, update: { unsubscribedAt: null }, create: { email } });
  }
  await createSession(user.id);
  await sendMail(email, 'Welcome to bulls2bear: your free first steps', welcomeEmail(name));
  return json({ ok: true }, 201);
}
