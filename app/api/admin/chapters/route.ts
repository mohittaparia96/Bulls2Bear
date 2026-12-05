import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { can } from '@/lib/roles';
import { sourceSchema, resolveSource, slugify } from '@/lib/videoInput';
import { refreshPublic } from '@/lib/refresh';

const schema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(150),
  summary: z.string().trim().max(600).default(''),
  durationSec: z.number().int().min(0).max(6 * 3600).default(0),
  isFree: z.boolean().optional(),
  source: sourceSchema,
});

/** Add a video (lesson) to an existing course. Content managers can add; only admins decide free/paid. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'videos.upload');
  if (g.res) return g.res;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the video details.' }, 400);
  const d = p.data;
  const course = await prisma.course.findUnique({ where: { id: d.courseId } });
  if (!course) return json({ error: 'Course not found.' }, 404);
  const src = resolveSource(d.source);
  if ('error' in src) return json({ error: src.error }, 400);
  // Content managers cannot set pricing: their new videos start as paid (locked) until an admin decides.
  const isFree = can(g.user.role, 'videos.pricing') ? !!d.isFree : false;
  let slug = slugify(d.title);
  for (let i = 2; await prisma.chapter.findUnique({ where: { courseId_slug: { courseId: course.id, slug } } }); i++) slug = `${slugify(d.title)}-${i}`;
  const last = await prisma.chapter.aggregate({ where: { courseId: course.id }, _max: { sortOrder: true } });
  const ch = await prisma.chapter.create({
    data: { courseId: course.id, slug, title: d.title, summary: d.summary, durationSec: d.durationSec, isFree, sortOrder: (last._max.sortOrder ?? -1) + 1, ...src },
  });
  await audit(g.user, 'chapter.create', `${course.title} › ${ch.title}`, { source: src.videoSource, isFree });
  refreshPublic();
  return json({ ok: true, id: ch.id }, 201);
}
