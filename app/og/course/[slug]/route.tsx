import { ImageResponse } from 'next/og';
import { prisma } from '@/lib/prisma';
import { Card } from '@/lib/ogCard';

export const revalidate = 86400;

/** Per-course share image (1200×630): course title, icon and price. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await prisma.course.findFirst({ where: { slug, published: true }, select: { title: true, pricePaise: true, level: true } });
  const sub = c ? `${c.level} · ${c.pricePaise === 0 ? 'Free course' : 'Free preview lessons'}` : 'Stock-market education';
  return new ImageResponse(<Card kicker="bulls2bear course" title={c?.title ?? 'bulls2bear'} sub={sub} />, { width: 1200, height: 630 });
}
