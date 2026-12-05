import { NextResponse, type NextRequest } from 'next/server';

const SESSION = 'b2b_session';
const HINT = 'b2b_in';

/**
 * Public pages are cached and identical for everyone; the browser asks /api/me for the logged-in parts.
 * The readable `b2b_in` hint tells it when to ask, so anonymous visitors make no extra request.
 * Keeps the hint in step with the real (httpOnly) session cookie for sessions created before it existed.
 */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const hasSession = req.cookies.has(SESSION);
  const hasHint = req.cookies.has(HINT);
  if (hasSession && !hasHint) {
    res.cookies.set(HINT, '1', { httpOnly: false, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/', maxAge: 30 * 864e2 });
  } else if (!hasSession && hasHint) {
    res.cookies.delete(HINT);
  }
  return res;
}

export const config = { matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|png|svg|webp|ico|txt|xml)$).*)'] };
