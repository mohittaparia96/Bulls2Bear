import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { sourceSchema, resolveSource, slugify } from '@/lib/videoInput';
import { shortFields } from '@/lib/adminSchemas';
import { refreshPublic } from '@/lib/refresh';


/** Post a new short (free, under a minute). Everyone on the team can post. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'videos.upload');
  if (g.res) return g.res;
  const p = shortFields.extend({ source: sourceSchema }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the short details.' }, 400);
  const { source, ...d } = p.data;
  const src = resolveSource(source);
  if ('error' in src) return json({ error: src.error }, 400);
  let slug = slugify(d.title);
  for (let i = 2; await prisma.short.findUnique({ where: { slug } }); i++) slug = `${slugify(d.title)}-${i}`;
  const last = await prisma.short.aggregate({ _max: { sortOrder: true } });
  const s = await prisma.short.create({ data: { ...d, courseSlug: d.courseSlug || null, slug, sortOrder: (last._max.sortOrder ?? -1) + 1, ...src } });
  await audit(g.user, 'short.create', s.title, { source: src.videoSource });
  refreshPublic();
  return json({ ok: true, id: s.id }, 201);
}
