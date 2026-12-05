import { NextResponse, type NextRequest } from 'next/server';

// Passes the request path to server components (the layout uses it for maintenance mode).
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set('x-path', req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|png|svg|webp|ico|txt|xml)$).*)'] };
