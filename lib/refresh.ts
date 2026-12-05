import 'server-only';
import { revalidatePath } from 'next/cache';

/**
 * Public pages are cached for up to 5 minutes. After an admin change (course, video, short, newsletter, switch)
 * this clears that cache so visitors see the change on their next page load.
 */
export function refreshPublic() {
  try { revalidatePath('/', 'layout'); } catch (e) { console.error('[refresh] revalidate failed', e); }
}
