import { NextRequest } from 'next/server';
import { z } from 'zod';
import { staffApi } from '@/lib/staff';
import { json } from '@/lib/security';
import { audit } from '@/lib/audit';
import { SWITCHES, NUMBERS, setRaw, flag, type SwitchKey, type NumberKey } from '@/lib/settings';
import { refreshPublic } from '@/lib/refresh';

const schema = z.union([
  z.object({ key: z.string(), on: z.boolean() }),
  z.object({ key: z.string(), value: z.number() }),
  z.object({ key: z.literal('pricing.offerUntil'), text: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Pick a date or leave it empty.') }),
]);

/** Super admin: flip a site switch or change a numeric setting. */
export async function PATCH(req: NextRequest) {
  const g = await staffApi(req, 'control.board');
  if (g.res) return g.res;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: 'Invalid setting.' }, 400);
  if ('on' in p.data) {
    const sw = SWITCHES.find((s) => s.key === p.data.key);
    if (!sw) return json({ error: 'Unknown switch.' }, 400);
    const before = await flag(sw.key as SwitchKey);
    await setRaw(sw.key, String(p.data.on), g.user.email);
    await audit(g.user, 'setting.toggle', sw.label, { from: before ? 'on' : 'off', to: p.data.on ? 'on' : 'off' });
    refreshPublic();
    return json({ ok: true });
  }
  if ('text' in p.data) {
    await setRaw(p.data.key, p.data.text, g.user.email);
    await audit(g.user, 'setting.number', 'Launch offer end date', { to: p.data.text || 'none' });
    refreshPublic();
    return json({ ok: true });
  }
  const def = NUMBERS[p.data.key as NumberKey];
  if (!def) return json({ error: 'Unknown setting.' }, 400);
  const v = Math.round(p.data.value);
  if (v < def.min || v > def.max) return json({ error: `Choose a value between ${def.min} and ${def.max}.` }, 400);
  await setRaw(p.data.key, String(v), g.user.email);
  await audit(g.user, 'setting.number', def.label, { to: v });
  refreshPublic();
  return json({ ok: true });
}
