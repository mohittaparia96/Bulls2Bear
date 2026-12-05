import 'server-only';
import { z } from 'zod';

/** Extracts the 11-character id from any YouTube link (watch, youtu.be, shorts, embed) or a bare id. */
export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1, 12) || null;
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch { /* not a URL */ }
  return null;
}

export const sourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('cloudinary'), publicId: z.string().min(3).max(200).regex(/^[A-Za-z0-9_\-/]+$/) }),
  z.object({ type: z.literal('youtube'), url: z.string().min(5).max(300) }),
]);
export type SourceInput = z.infer<typeof sourceSchema>;

/** Turns the form's video source into the stored fields. */
export function resolveSource(src: SourceInput): { videoSource: string; videoId: string } | { error: string } {
  if (src.type === 'cloudinary') return { videoSource: 'cloudinary', videoId: src.publicId };
  const id = youtubeId(src.url);
  return id ? { videoSource: 'youtube', videoId: id } : { error: 'That does not look like a YouTube link.' };
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';

export const ACCENTS = ['green', 'lime', 'gold', 'cyan', 'violet', 'pink'] as const;
