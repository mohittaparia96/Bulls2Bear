import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { ownedCourseIds } from '@/lib/queries';

export const dynamic = 'force-dynamic';

/** Who is logged in, which courses they own and which chapters they finished. Never cached. */
export async function GET() {
  const user = await getCurrentUser();
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!user) return Response.json({ user: null, owned: [], done: [] }, { headers });
  const [owned, done] = await Promise.all([
    ownedCourseIds(user),
    prisma.progress.findMany({ where: { userId: user.id, completed: true }, select: { chapterId: true } }),
  ]);
  return Response.json({
    user: { name: user.name, email: user.email, role: user.role },
    owned: [...owned], done: done.map((d) => d.chapterId),
  }, { headers });
}
