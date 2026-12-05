import { prisma } from '@/lib/prisma';
import { requireStaff } from '@/lib/auth';
import { allSwitches, num, getRaw } from '@/lib/settings';
import { ACTION_LABEL } from '@/lib/audit';
import { STAFF_ROLES } from '@/lib/roles';
import { paymentsLive } from '@/lib/config';
import { cloudinaryReady, lastUsage } from '@/lib/cloudinary';
import AdminShell from '@/components/admin/AdminShell';
import ControlBoard from './ControlBoard';

export const metadata = { title: 'Control board', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ControlPage({ searchParams }: { searchParams: Promise<{ member?: string; days?: string }> }) {
  const user = await requireStaff('control.board', '/admin/control');
  const { member, days: d } = await searchParams;
  const days = Math.min(3650, Math.max(1, Number(d) || 7));
  const [switches, alertPercent, dailyLimit, offerUntil, team, logs, usage] = await Promise.all([
    allSwitches(),
    num('storage.alertPercent'),
    num('newsletter.dailyLimit'),
    getRaw('pricing.offerUntil'),
    prisma.user.findMany({ where: { role: { in: STAFF_ROLES } }, orderBy: [{ role: 'desc' }, { createdAt: 'asc' }] }),
    prisma.auditLog.findMany({
      where: { ...(member && { userId: member }), createdAt: { gte: new Date(Date.now() - days * 864e5) } },
      orderBy: { createdAt: 'desc' }, take: 300,
    }),
    lastUsage(),
  ]);
  const lastSeen = await prisma.session.groupBy({ by: ['userId'], where: { userId: { in: team.map((t) => t.id) } }, _max: { lastSeenAt: true } });
  const seen = new Map(lastSeen.map((s) => [s.userId, s._max.lastSeenAt]));
  return (
    <AdminShell user={user} active="control" title="Control board" intro="Switch site features on or off, manage team logins, and review what each team member has done.">
      <ControlBoard
        me={user.id}
        switches={switches.map((s) => ({ key: s.key, label: s.label, desc: s.desc, group: s.group, on: s.on }))}
        alertPercent={alertPercent}
        dailyLimit={dailyLimit}
        offerUntil={offerUntil ?? ''}
        status={{ razorpayKeys: paymentsLive(), cloudinary: cloudinaryReady(), usage: usage ? `${usage.percent.toFixed(1)}% used` : null }}
        team={team.map((t) => ({ id: t.id, name: t.name, email: t.email, role: t.role, disabled: t.disabled, mustChangePassword: t.mustChangePassword, lastSeen: seen.get(t.id)?.toISOString() ?? null }))}
        filter={{ member: member ?? '', days }}
        logs={logs.map((l) => ({ id: l.id, at: l.createdAt.toISOString(), who: l.userEmail, role: l.role, action: ACTION_LABEL[l.action] ?? l.action, target: l.target, details: l.details, ip: l.ip }))}
      />
    </AdminShell>
  );
}
