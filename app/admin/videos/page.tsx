import { prisma } from '@/lib/prisma';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/roles';
import { flag } from '@/lib/settings';
import { cloudinaryReady, checkStorage, lastUsage, MAX_UPLOAD_MB } from '@/lib/cloudinary';
import AdminShell from '@/components/admin/AdminShell';
import VideoManager from './VideoManager';

export const metadata = { title: 'Video manager', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function VideosPage() {
  const user = await requireStaff('videos.view', '/admin/videos');
  await checkStorage(6).catch(() => null); // at most every 6 hours; alerts admins when nearly full
  const [courses, shorts, uploadsCloudinary, uploadsContent, usage] = await Promise.all([
    prisma.course.findMany({ orderBy: { sortOrder: 'asc' }, include: { chapters: { orderBy: { sortOrder: 'asc' } }, _count: { select: { enrollments: true } } } }),
    prisma.short.findMany({ orderBy: { sortOrder: 'asc' } }),
    flag('uploads.cloudinary'), flag('uploads.content'), lastUsage(),
  ]);
  const perms = { courses: can(user.role, 'courses.manage'), pricing: can(user.role, 'videos.pricing'), remove: can(user.role, 'videos.delete') };
  const blockedForMe = user.role === 'CONTENT' && !uploadsContent;
  return (
    <AdminShell user={user} active="videos" title="Video manager"
      intro={perms.courses ? 'Create courses, set prices, add or replace videos, and decide which videos are free.' : 'Add new videos to courses, post shorts, and edit or re-upload existing videos.'}>
      <VideoManager
        perms={perms}
        blocked={blockedForMe}
        cloudinary={{ ready: cloudinaryReady(), on: uploadsCloudinary, maxMb: MAX_UPLOAD_MB }}
        usage={usage}
        courses={courses.map((c) => ({
          id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle, category: c.category, level: c.level, description: c.description,
          outcomes: (() => { try { return JSON.parse(c.outcomes) as string[]; } catch { return []; } })(),
          price: c.pricePaise / 100, mrp: c.mrpPaise / 100, accent: c.accent, icon: c.icon, instructor: c.instructor, published: c.published,
          students: c._count.enrollments,
          chapters: c.chapters.map((ch) => ({ id: ch.id, slug: ch.slug, title: ch.title, summary: ch.summary, durationSec: ch.durationSec, isFree: ch.isFree, videoSource: ch.videoSource, videoId: ch.videoId, sortOrder: ch.sortOrder })),
        }))}
        shorts={shorts.map((s) => ({ id: s.id, slug: s.slug, title: s.title, category: s.category, durationSec: s.durationSec, emoji: s.emoji, accent: s.accent, courseSlug: s.courseSlug, published: s.published, videoSource: s.videoSource, videoId: s.videoId }))}
      />
    </AdminShell>
  );
}
