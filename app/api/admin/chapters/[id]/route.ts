import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { can } from '@/lib/roles';
import { destroyVideo } from '@/lib/cloudinary';
import { sourceSchema, resolveSource } from '@/lib/videoInput';
import { refreshPublic } from '@/lib/refresh';

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  summary: z.string().trim().max(600).optional(),
  durationSec: z.number().int().min(0).max(6 * 3600).optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isFree: z.boolean().optional(),
  source: sourceSchema.optional(),
});

/** Edit a video: text, order, re-upload (everyone on the team), free/paid (admins only). */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'videos.upload');
  if (g.res) return g.res;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the video details.' }, 400);
  const d = p.data;
  const before = await prisma.chapter.findUnique({ where: { id }, include: { course: { select: { title: true } } } });
  if (!before) return json({ error: 'Video not found.' }, 404);
  if (d.isFree !== undefined && d.isFree !== before.isFree && !can(g.user.role, 'videos.pricing')) {
    return json({ error: 'Only admins can make a video free or paid.' }, 403);
  }
  let src: { videoSource: string; videoId: string } | null = null;
  if (d.source) {
    const r = resolveSource(d.source);
    if ('error' in r) return json({ error: r.error }, 400);
    src = r;
  }
  await prisma.chapter.update({
    where: { id },
    data: {
      ...(d.title !== undefined && { title: d.title }), ...(d.summary !== undefined && { summary: d.summary }),
      ...(d.durationSec !== undefined && { durationSec: d.durationSec }), ...(d.sortOrder !== undefined && { sortOrder: d.sortOrder }),
      ...(d.isFree !== undefined && { isFree: d.isFree }), ...(src ?? {}),
    },
  });
  const name = `${before.course.title} › ${d.title ?? before.title}`;
  if (src && (src.videoId !== before.videoId || src.videoSource !== before.videoSource)) {
    if (before.videoSource === 'cloudinary') await destroyVideo(before.videoId);
    await audit(g.user, 'chapter.replace', name, { from: before.videoSource, to: src.videoSource });
    refreshPublic();
  }
  if (d.isFree !== undefined && d.isFree !== before.isFree) await audit(g.user, 'chapter.pricing', name, { isFree: d.isFree });
  if (d.title !== undefined || d.summary !== undefined || d.durationSec !== undefined || d.sortOrder !== undefined) {
    await audit(g.user, 'chapter.update', name, { title: d.title !== undefined && d.title !== before.title ? { from: before.title, to: d.title } : undefined });
    refreshPublic();
  }
  return json({ ok: true });
}

/** Remove a video (admins only). */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'videos.delete');
  if (g.res) return g.res;
  const { id } = await params;
  const ch = await prisma.chapter.findUnique({ where: { id }, include: { course: { select: { title: true } } } });
  if (!ch) return json({ error: 'Video not found.' }, 404);
  await prisma.chapter.delete({ where: { id } });
  if (ch.videoSource === 'cloudinary') await destroyVideo(ch.videoId);
  await audit(g.user, 'chapter.delete', `${ch.course.title} › ${ch.title}`);
  refreshPublic();
  return json({ ok: true });
}
