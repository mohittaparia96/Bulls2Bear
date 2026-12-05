import 'server-only';
import { getRaw } from './settings';

/**
 * Struck-through "MRP" prices are shown only during a dated launch offer set on the control board.
 * A reference price that was never really charged is a misleading-pricing risk, so by default
 * visitors see just the actual price.
 */
export async function launchOffer(): Promise<{ active: boolean; until: string | null; label: string | null }> {
  const until = (await getRaw('pricing.offerUntil')) || null;
  if (!until || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return { active: false, until: null, label: null };
  const end = new Date(`${until}T23:59:59+05:30`);
  const active = end.getTime() >= Date.now();
  const label = active ? `Launch price until ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}` : null;
  return { active, until, label };
}

/** The MRP to display: the real one during an offer, otherwise equal to the price (so no strike-through). */
export const shownMrp = (price: number, mrp: number, offerActive: boolean) => (offerActive && mrp > price ? mrp : price);
