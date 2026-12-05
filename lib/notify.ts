import 'server-only';
import { prisma } from './prisma';
import { sendMail, emailLayout, escapeHtml } from './mail';
import { config } from './config';

/** In-app notice + email to every active admin and super admin (and the business inbox). */
export async function notifyAdmins(level: 'info' | 'warning' | 'danger', title: string, body: string) {
  const admins = await prisma.user.findMany({ where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, disabled: false }, select: { id: true, email: true } });
  if (admins.length) await prisma.notification.createMany({ data: admins.map((a) => ({ userId: a.id, level, title, body })) });
  const html = emailLayout(escapeHtml(title), `<p>${escapeHtml(body)}</p><p><a href="${config.appUrl}/admin" style="color:#2fd897">Open the admin console</a></p>`);
  // Placeholder team logins (@team.bulls2bear.com) have no mailbox, so they only get the in-app notice.
  const to = new Set([config.contactEmail, ...admins.map((a) => a.email).filter((e) => !e.endsWith('@team.bulls2bear.com'))]);
  await Promise.all([...to].map((addr) => sendMail(addr, `[bulls2bear] ${title}`, html)));
}
