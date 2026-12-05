import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import type { CurrentUser } from '@/lib/auth';
import { can, ROLE_LABEL } from '@/lib/roles';
import Notifications from './Notifications';

/** Header for every admin page: role badge, tabs this role may open, and unread notices. */
export default async function AdminShell({ user, active, title, intro, children }: {
  user: CurrentUser; active: 'overview' | 'videos' | 'newsletters' | 'control'; title: string; intro?: React.ReactNode; children: React.ReactNode;
}) {
  const [notes, waiting] = await Promise.all([
    prisma.notification.findMany({ where: { userId: user.id, readAt: null }, orderBy: { createdAt: 'desc' }, take: 10 }),
    can(user.role, 'newsletter.approve') ? prisma.newsletter.count({ where: { status: 'PENDING' } }) : Promise.resolve(0),
  ]);
  const tabs = [
    { key: 'overview', href: '/admin', label: '📊 Overview', show: can(user.role, 'overview.view') },
    { key: 'videos', href: '/admin/videos', label: '🎬 Video manager', show: can(user.role, 'videos.view') },
    { key: 'newsletters', href: '/admin/newsletters', label: `📰 Newsletters${waiting ? ` (${waiting} to approve)` : ''}`, show: can(user.role, 'newsletter.write') },
    { key: 'control', href: '/admin/control', label: '🎛️ Control board', show: can(user.role, 'control.board') },
  ].filter((t) => t.show);
  return (
    <div className="wrap admin-area" style={{ paddingBottom: 100 }}>
      <div className="admin-top">
        <nav className="admin-tabs" aria-label="Admin sections">
          {tabs.map((t) => <Link key={t.key} href={t.href} className={`admin-tab ${active === t.key ? 'on' : ''}`}>{t.label}</Link>)}
        </nav>
        <div className="admin-who">
          <span className={`role-pill role-${user.role}`}>{ROLE_LABEL[user.role] ?? user.role}</span>
          <span className="muted">{user.email}</span>
          <Link href="/account/password" className="muted" style={{ fontSize: 13 }}>Change password</Link>
        </div>
      </div>
      {notes.length > 0 && <Notifications items={notes.map((n) => ({ id: n.id, level: n.level, title: n.title, body: n.body, at: n.createdAt.toISOString() }))} />}
      <div className="page-head" style={{ paddingTop: 26 }}>
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      {children}
    </div>
  );
}
