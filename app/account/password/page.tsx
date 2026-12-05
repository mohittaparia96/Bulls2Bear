import { requireUser } from '@/lib/auth';
import { staffHome } from '@/lib/roles';
import ChangePasswordForm from './ChangePasswordForm';

export const metadata = { title: 'Change password', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ChangePassword({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await requireUser('/account/password');
  const { next } = await searchParams;
  const dest = next && next.startsWith('/') && !next.startsWith('//') ? next : staffHome(user.role);
  return (
    <div className="wrap" style={{ maxWidth: 520, padding: '60px 0 100px' }}>
      <span className="kicker">🔐 Account security</span>
      <h1 style={{ marginTop: 10 }}>{user.mustChangePassword ? 'Set your own password' : 'Change password'}</h1>
      <p className="muted" style={{ marginTop: 10 }}>
        {user.mustChangePassword
          ? 'You logged in with a password someone gave you. Choose your own before continuing. Other devices will be signed out.'
          : 'Other devices will be signed out after the change.'}
      </p>
      <ChangePasswordForm next={dest} />
    </div>
  );
}
