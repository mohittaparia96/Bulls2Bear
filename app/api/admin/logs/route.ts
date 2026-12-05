import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { staffApi } from '@/lib/staff';
import { audit, ACTION_LABEL } from '@/lib/audit';

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // stop spreadsheet formula injection
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Super admin: download the activity log as CSV. ?member=<userId>&days=<n> */
export async function GET(req: NextRequest) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  const member = req.nextUrl.searchParams.get('member') || undefined;
  const days = Math.min(3650, Math.max(1, Number(req.nextUrl.searchParams.get('days')) || 30));
  const rows = await prisma.auditLog.findMany({
    where: { ...(member && { userId: member }), createdAt: { gte: new Date(Date.now() - days * 864e5) } },
    orderBy: { createdAt: 'desc' }, take: 20000,
  });
  await audit(g.user, 'logs.export', member ? rows[0]?.userEmail ?? member : 'everyone', { days, rows: rows.length });
  const head = ['When (IST)', 'Team member', 'Role', 'Action', 'Subject', 'Details', 'IP'];
  const lines = rows.map((r) => [
    r.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), r.userEmail, r.role, ACTION_LABEL[r.action] ?? r.action, r.target, r.details, r.ip,
  ].map(csvCell).join(','));
  const name = `bulls2bear-activity-${member ? rows[0]?.userEmail?.split('@')[0] ?? 'member' : 'all'}-${days}d.csv`;
  return new Response('﻿' + [head.map(csvCell).join(','), ...lines].join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
  });
}
