import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { destroyVideo } from '@/lib/cloudinary';
import { courseFields } from '@/lib/adminSchemas';
import { refreshPublic } from '@/lib/refresh';

type Ctx = { params: Promise<{ id: string }> };

/** Edit a course: details, price, publish state, order (admins only). */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'courses.manage');
  if (g.res) return g.res;
  const { id } = await params;
  const before = await prisma.course.findUnique({ where: { id } });
  if (!before) return json({ error: 'Course not found.' }, 404);
  const body = await req.json().catch(() => ({}));
  const p = courseFields.partial().extend({ sortOrder: courseFields.shape.price.optional() }).safeParse(body);
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the course details.' }, 400);
  const d = p.data;
  const price = d.price ?? before.pricePaise / 100;
  const mrp = d.mrp ?? before.mrpPaise / 100;
  if (mrp && mrp < price) return json({ error: 'MRP cannot be lower than the selling price.' }, 400);
  const data = {
    ...(d.title !== undefined && { title: d.title }), ...(d.subtitle !== undefined && { subtitle: d.subtitle }),
    ...(d.category !== undefined && { category: d.category }), ...(d.level !== undefined && { level: d.level }),
    ...(d.description !== undefined && { description: d.description }), ...(d.outcomes !== undefined && { outcomes: JSON.stringify(d.outcomes) }),
    ...(d.price !== undefined && { pricePaise: d.price * 100 }), ...(d.mrp !== undefined && { mrpPaise: d.mrp * 100 }),
    ...(d.accent !== undefined && { accent: d.accent }), ...(d.icon !== undefined && { icon: d.icon }),
    ...(d.instructor !== undefined && { instructor: d.instructor }), ...(d.published !== undefined && { published: d.published }),
    ...(d.sortOrder !== undefined && { sortOrder: d.sortOrder }),
  };
  await prisma.course.update({ where: { id }, data });
  const changes: Record<string, unknown> = {};
  if (d.price !== undefined && d.price * 100 !== before.pricePaise) changes.price = { from: before.pricePaise / 100, to: d.price };
  if (d.mrp !== undefined && d.mrp * 100 !== before.mrpPaise) changes.mrp = { from: before.mrpPaise / 100, to: d.mrp };
  if (d.published !== undefined && d.published !== before.published) changes.published = d.published;
  if (d.title !== undefined && d.title !== before.title) changes.title = { from: before.title, to: d.title };
  await audit(g.user, 'course.update', before.title, Object.keys(changes).length ? changes : { fields: Object.keys(data) });
  refreshPublic();
  return json({ ok: true });
}

/**
 * Delete a course (admins only). Refused while students own it: unpublish instead, so buyers keep access.
 */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const g = await staffApi(req, 'courses.manage');
  if (g.res) return g.res;
  const { id } = await params;
  const course = await prisma.course.findUnique({ where: { id }, include: { chapters: true, _count: { select: { enrollments: true } } } });
  if (!course) return json({ error: 'Course not found.' }, 404);
  const paid = await prisma.order.count({ where: { courseId: id, status: 'PAID' } });
  if (course._count.enrollments > 0 || paid > 0) {
    return json({ error: `${course._count.enrollments} student(s) own this course, so it can't be deleted. Unpublish it instead: buyers keep access and it disappears from the site.` }, 409);
  }
  await prisma.course.delete({ where: { id } });
  for (const ch of course.chapters) if (ch.videoSource === 'cloudinary') await destroyVideo(ch.videoId);
  await audit(g.user, 'course.delete', course.title, { chapters: course.chapters.length });
  refreshPublic();
  return json({ ok: true });
}
