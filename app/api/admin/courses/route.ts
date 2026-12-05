import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { slugify } from '@/lib/videoInput';
import { courseFields } from '@/lib/adminSchemas';
import { refreshPublic } from '@/lib/refresh';


/** Create a course (admins only). New courses start unpublished until videos are added. */
export async function POST(req: NextRequest) {
  const g = await staffApi(req, 'courses.manage');
  if (g.res) return g.res;
  const p = courseFields.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0]?.message ?? 'Check the course details.' }, 400);
  const d = p.data;
  if (d.mrp && d.mrp < d.price) return json({ error: 'MRP cannot be lower than the selling price.' }, 400);
  let slug = slugify(d.title);
  for (let i = 2; await prisma.course.findUnique({ where: { slug } }); i++) slug = `${slugify(d.title)}-${i}`;
  const last = await prisma.course.aggregate({ _max: { sortOrder: true } });
  const course = await prisma.course.create({
    data: {
      slug, title: d.title, subtitle: d.subtitle, category: d.category, level: d.level, description: d.description,
      outcomes: JSON.stringify(d.outcomes), pricePaise: d.price * 100, mrpPaise: (d.mrp || d.price) * 100,
      accent: d.accent, icon: d.icon, instructor: d.instructor, published: d.published, sortOrder: (last._max.sortOrder ?? 0) + 1,
    },
  });
  await audit(g.user, 'course.create', course.title, { price: d.price, published: d.published });
  refreshPublic();
  return json({ ok: true, id: course.id, slug }, 201);
}
