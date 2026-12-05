'use client';
import { usePathname } from 'next/navigation';
import { isStaff } from '@/lib/roles';
import { useMe } from './Me';

const OPEN = ['/login', '/admin', '/account', '/forgot-password', '/reset-password', '/newsletter/unsubscribe'];

/** Maintenance mode: visitors see "back soon"; team members and the login pages work as normal. */
export default function MaintenanceGate({ on, children }: { on: boolean; children: React.ReactNode }) {
  const path = usePathname() ?? '/';
  const { ready, user } = useMe();
  if (!on || OPEN.some((p) => path === p || path.startsWith(p + '/')) || (ready && isStaff(user?.role))) return <>{children}</>;
  if (!ready) return <div style={{ minHeight: '60vh' }} />;
  return (
    <div className="wrap" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: '80px 0' }}>
      <div>
        <span className="kicker">🛠️ Back soon</span>
        <h1 style={{ marginTop: 14 }}>We&apos;re making bulls2bear better.</h1>
        <p className="muted" style={{ marginTop: 12 }}>The site is under scheduled maintenance. Please check back shortly, or write to info@bulls2bear.com.</p>
      </div>
    </div>
  );
}
