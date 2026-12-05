import 'server-only';
import { prisma } from './prisma';

/** On/off switches shown on the super admin control board. `def` is the value until someone changes it. */
export const SWITCHES = [
  { key: 'payments.razorpay', label: 'Razorpay payments', desc: 'Students can buy courses. Off = Buy buttons say payments are paused. Payments already in progress still complete.', def: true, group: 'Money' },
  { key: 'auth.signups', label: 'New student sign-ups', desc: 'Off = the sign-up form is closed. Existing students can still log in.', def: true, group: 'Students' },
  { key: 'video.playback', label: 'Video playback', desc: 'Off = students cannot play any video (team members still can). Emergency stop.', def: true, group: 'Students' },
  { key: 'uploads.content', label: 'Content manager uploads', desc: 'Off = the content manager cannot add or change videos. Admins are not affected.', def: true, group: 'Content' },
  { key: 'uploads.cloudinary', label: 'Cloudinary uploads', desc: 'Off = nobody can upload files to Cloudinary (YouTube links still work). Use this if storage is nearly full.', def: true, group: 'Content' },
  { key: 'newsletter.content', label: 'Content manager newsletters', desc: 'Off = the content manager cannot write or edit newsletters. Admins are not affected.', def: true, group: 'Content' },
  { key: 'newsletter.email', label: 'Newsletter emails', desc: 'Off = approved newsletters still go on the site, but emails to subscribers pause. Switch on again to continue where it stopped.', def: true, group: 'Content' },
  { key: 'forms.enquiries', label: 'Enquiry / contact form', desc: 'Off = the contact form is closed.', def: true, group: 'Forms' },
  { key: 'forms.newsletter', label: 'Newsletter sign-up', desc: 'Off = the newsletter box is closed.', def: true, group: 'Forms' },
  { key: 'forms.webinars', label: 'Webinar registration', desc: 'Off = webinar registration is closed.', def: true, group: 'Forms' },
  { key: 'site.maintenance', label: 'Maintenance mode', desc: 'On = visitors see a "back soon" page (within a minute). Team members can still log in and use everything.', def: false, group: 'Site' },
] as const;
export type SwitchKey = (typeof SWITCHES)[number]['key'];

/** Numeric settings. */
export const NUMBERS = {
  'storage.alertPercent': { label: 'Storage alert at % used', def: 90, min: 50, max: 99 },
  'newsletter.dailyLimit': { label: 'Newsletter emails per day', def: 450, min: 10, max: 10000 },
} as const;
export type NumberKey = keyof typeof NUMBERS;

let cache: { at: number; map: Map<string, string> } | null = null;
const TTL_MS = 5000;

async function all() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  try {
    const rows = await prisma.setting.findMany();
    cache = { at: Date.now(), map: new Map(rows.map((r) => [r.key, r.value])) };
  } catch (e) {
    console.error('[settings] read failed, using defaults', e);
    cache = { at: Date.now(), map: new Map() };
  }
  return cache.map;
}

export async function flag(key: SwitchKey): Promise<boolean> {
  const v = (await all()).get(key);
  const def = SWITCHES.find((s) => s.key === key)!.def;
  return v === undefined ? def : v === 'true';
}

export async function num(key: NumberKey): Promise<number> {
  const v = Number((await all()).get(key));
  const d = NUMBERS[key];
  return Number.isFinite(v) && v >= d.min && v <= d.max ? v : d.def;
}

export async function getRaw(key: string) { return (await all()).get(key); }

export async function setRaw(key: string, value: string, by?: string) {
  await prisma.setting.upsert({ where: { key }, update: { value, updatedBy: by ?? null }, create: { key, value, updatedBy: by ?? null } });
  cache = null;
}

export async function allSwitches() {
  const map = await all();
  return SWITCHES.map((s) => ({ ...s, on: map.has(s.key) ? map.get(s.key) === 'true' : s.def }));
}
