'use client';
import Link from 'next/link';
import { isStaff, staffHome } from '@/lib/roles';
import { useMe } from './Me';
import MobileMenu from './MobileMenu';

/** Log in / Sign up, or the logged-in user's links. Filled in the browser so the page itself can be cached. */
export default function HeaderUser() {
  const { user } = useMe();
  return (
    <>
      {user ? (
        <>
          {isStaff(user.role) && <Link href={staffHome(user.role)} className="btn btn-ghost btn-sm hide-m">Admin</Link>}
          <Link href="/dashboard" className="btn btn-ghost btn-sm hide-m">My learning</Link>
          <Link href="/dashboard" className="avatar" title={user.email}>{user.name.charAt(0).toUpperCase()}</Link>
        </>
      ) : (
        <>
          <Link href="/login" className="btn btn-ghost btn-sm hide-m">Log in</Link>
          <Link href="/signup" className="btn btn-primary btn-sm hide-s">Sign up</Link>
        </>
      )}
      <MobileMenu loggedIn={!!user} isAdmin={isStaff(user?.role)} adminHref={staffHome(user?.role)} />
    </>
  );
}
