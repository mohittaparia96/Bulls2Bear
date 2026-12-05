import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { destroyVideo } from '@/lib/cloudinary';
import { sourceSchema, resolveSource } from '@/lib/videoInput';
import { shortFields } from '@/lib/adminSchemas';
import { refreshPublic } from '@/lib/refresh';

type Ctx = { params: Promise<{ id: string }> };

/** Edit or re-upload a short. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'videos.upload');
  if (g.res) return g.res;
  const { id } = await params;
  const p = shortFields.partial().extend({ source: sourceSchema.optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the short details.' }, 400);
  const before = await prisma.short.findUnique({ where: { id } });
  if (!before) return json({ error: 'Short not found.' }, 404);
  const { source, ...d } = p.data;
  let src: { videoSource: string; videoId: string } | null = null;
  if (source) {
    const r = resolveSource(source);
    if ('error' in r) return json({ error: r.error }, 400);
    src = r;
  }
  await prisma.short.update({ where: { id }, data: { ...d, ...(d.courseSlug !== undefined && { courseSlug: d.courseSlug || null }), ...(src ?? {}) } });
  if (src && (src.videoId !== before.videoId || src.videoSource !== before.videoSource)) {
    if (before.videoSource === 'cloudinary') await destroyVideo(before.videoId);
    await audit(g.user, 'short.replace', d.title ?? before.title, { to: src.videoSource });
    refreshPublic();
  }
  if (Object.keys(d).length) await audit(g.user, 'short.update', d.title ?? before.title, { fields: Object.keys(d) });
  return json({ ok: true });
}

/** Remove a short (admins only). */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'videos.delete');
  if (g.res) return g.res;
  const { id } = await params;
  const s = await prisma.short.findUnique({ where: { id } });
  if (!s) return json({ error: 'Short not found.' }, 404);
  await prisma.short.delete({ where: { id } });
  if (s.videoSource === 'cloudinary') await destroyVideo(s.videoId);
  await audit(g.user, 'short.delete', s.title);
  refreshPublic();
  return json({ ok: true });
}
