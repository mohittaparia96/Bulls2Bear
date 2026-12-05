import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { segments } from '@/data/research';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL || 'https://bulls2bear.com';
  const [courses, letters] = await Promise.all([
    prisma.course.findMany({ where: { published: true }, select: { slug: true } }),
    prisma.newsletter.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true } }),
  ]);
  return [
    '', '/courses', '/shorts', '/academy', '/research', ...segments.map((s) => `/research/${s.slug}`), '/about', '/join', '/support', '/app', '/contact', '/newsletter', '/terms', '/privacy', '/refund-policy', '/disclaimer',
    ...courses.map((c) => `/courses/${c.slug}`),
    ...letters.map((l) => `/newsletter/${l.slug}`),
  ].map((p) => ({ url: `${base}${p}` }));
}
