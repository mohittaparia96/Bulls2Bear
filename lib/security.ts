import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { config } from './config';
import { prisma } from './prisma';

/** Basic CSRF defence for JSON POST endpoints: the Origin header must match this site. */
export function badOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  if (!origin) return null; // same-origin fetches from some browsers omit Origin on GET; POST from our pages always sends it
  // Same-origin = the configured site URL, or the exact host this request was sent to.
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '');
  const allowed = new Set([new URL(config.appUrl).origin, req.nextUrl.origin, ...(host ? [`${proto}://${host}`] : [])]);
  if (!allowed.has(origin)) return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  return null;
}

/** Client IP as reported by the hosting platform (not spoofable there); falls back for local dev. */
function clientIp(req: NextRequest) {
  return (
    req.headers.get('x-real-ip') ||
    req.headers.get('x-nf-client-connection-ip') ||
    (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
    'local'
  );
}

/** In-memory fallback, used only if the database is unreachable. */
const buckets = new Map<string, { count: number; reset: number }>();
function memoryHit(id: string, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(id);
  if (!b || b.reset < now) { buckets.set(id, { count: 1, reset: now + windowMs }); return 1; }
  return ++b.count;
}

/**
 * Rate limiter shared by every server instance: one atomic upsert per request on the RateLimit table.
 * Serverless hosts (Vercel, Netlify) run many short-lived instances, so a per-instance memory counter
 * would let attackers retry far more often than intended.
 */
export async function rateLimited(req: NextRequest, key: string, limit = 10, windowMs = 60_000): Promise<NextResponse | null> {
  const id = `${key}:${clientIp(req)}`.slice(0, 200);
  let count: number;
  try {
    const secs = Math.ceil(windowMs / 1000);
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${id}, 1, NOW() + make_interval(secs => ${secs}))
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < NOW() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < NOW() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    count = Number(rows[0]?.count ?? 1);
    // Occasionally clear expired rows so the table stays small.
    if (Math.random() < 0.01) await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < NOW() - INTERVAL '1 day'`;
  } catch (e) {
    console.error('[rate-limit] database unavailable, using memory fallback', e);
    count = memoryHit(id, windowMs);
  }
  if (count > limit) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a minute and try again.' }, { status: 429 });
  }
  return null;
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
