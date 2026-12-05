import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { cloudinaryReady, uploadBuffer } from '@/lib/cloudinary';

export const runtime = 'nodejs';
export const maxDuration = 26;
const VIDEO_DIR = join(process.cwd(), 'storage', 'videos');
const BATCH = 4;

/**
 * Super admin, one-time: moves the original videos (shipped with the site) to Cloudinary, a few per call.
 * The control board calls this repeatedly until nothing is left.
 */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  if (!cloudinaryReady()) return json({ error: 'Cloudinary is not connected.' }, 503);

  const chapters = await prisma.chapter.findMany({ where: { videoSource: 'site' }, take: BATCH, include: { course: { select: { title: true } } }, orderBy: { id: 'asc' } });
  const shorts = chapters.length < BATCH ? await prisma.short.findMany({ where: { videoSource: 'site' }, take: BATCH - chapters.length, orderBy: { id: 'asc' } }) : [];
  const errors: string[] = [];
  let moved = 0;

  for (const ch of chapters) {
    try {
      const file = await readFile(join(VIDEO_DIR, basename(ch.videoId)));
      const up = await uploadBuffer(file, basename(ch.videoId));
      await prisma.chapter.update({ where: { id: ch.id }, data: { videoSource: 'cloudinary', videoId: up.publicId } });
      moved++;
    } catch (e) {
      errors.push(`${ch.course.title} › ${ch.title}: ${(e as Error).message}`);
    }
  }
  for (const s of shorts) {
    try {
      const file = await readFile(join(VIDEO_DIR, basename(s.videoId)));
      const up = await uploadBuffer(file, basename(s.videoId));
      await prisma.short.update({ where: { id: s.id }, data: { videoSource: 'cloudinary', videoId: up.publicId } });
      moved++;
    } catch (e) {
      errors.push(`Short › ${s.title}: ${(e as Error).message}`);
    }
  }
  const remaining = (await prisma.chapter.count({ where: { videoSource: 'site' } })) + (await prisma.short.count({ where: { videoSource: 'site' } }));
  if (moved) await audit(g.user, 'videos.migrate', `${moved} original video(s) moved to Cloudinary`, { remaining });
  return json({ moved, remaining, errors });
}
