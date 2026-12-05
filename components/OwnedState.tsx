'use client';
import { useMe } from './Me';

/** Shows `owned` content once the browser knows the visitor owns the course; otherwise the public version. */
export function IfOwned({ courseId, owned, children }: { courseId: string; owned: React.ReactNode; children: React.ReactNode }) {
  const { owned: set } = useMe();
  return <>{set.has(courseId) ? owned : children}</>;
}
