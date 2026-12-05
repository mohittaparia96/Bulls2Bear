import 'server-only';
import { headers } from 'next/headers';
import { prisma } from './prisma';

type Actor = { id: string; email: string; role: string };

/** Records a team action. Never throws: logging must not break the action itself. */
export async function audit(actor: Actor, action: string, target?: string | null, details?: unknown) {
  try {
    const h = await headers().catch(() => null);
    const ip = h ? (h.get('x-real-ip') || h.get('x-nf-client-connection-ip') || (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || null) : null;
    await prisma.auditLog.create({
      data: {
        userId: actor.id, userEmail: actor.email, role: actor.role, action,
        target: target ? String(target).slice(0, 300) : null,
        details: details === undefined ? null : JSON.stringify(details).slice(0, 4000),
        ip,
      },
    });
  } catch (e) {
    console.error('[audit] failed', e);
  }
}

/** Plain-English names for actions in the activity log. */
export const ACTION_LABEL: Record<string, string> = {
  'auth.login': 'Logged in', 'auth.logout': 'Logged out', 'auth.password': 'Changed own password',
  'course.create': 'Created course', 'course.update': 'Edited course', 'course.delete': 'Deleted course',
  'chapter.create': 'Added video', 'chapter.update': 'Edited video', 'chapter.replace': 'Re-uploaded video', 'chapter.delete': 'Deleted video', 'chapter.pricing': 'Changed free/paid',
  'short.create': 'Added short', 'short.update': 'Edited short', 'short.replace': 'Re-uploaded short', 'short.delete': 'Deleted short',
  'student.grant': 'Granted course access', 'setting.toggle': 'Flipped a switch', 'setting.number': 'Changed a setting',
  'team.update': 'Edited team member', 'team.reset': 'Reset a password', 'team.disable': 'Disabled account', 'team.enable': 'Enabled account',
  'newsletter.create': 'Started a newsletter', 'newsletter.update': 'Edited newsletter', 'newsletter.submit': 'Sent newsletter for approval',
  'newsletter.approve': 'Approved and published newsletter', 'newsletter.reject': 'Sent newsletter back for changes', 'newsletter.unpublish': 'Took newsletter off the site',
  'newsletter.republish': 'Put newsletter back on the site', 'newsletter.delete': 'Deleted newsletter', 'newsletter.email': 'Started newsletter emails', 'newsletter.test': 'Sent a test newsletter email',
  'upload.sign': 'Started an upload', 'videos.migrate': 'Moved original videos to Cloudinary', 'logs.export': 'Downloaded activity log',
};
