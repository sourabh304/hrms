import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** Session cookies set (httpOnly) by the API on sign-in. */
const WORKSPACE_SESSION = 'segue_rt';
const ROOT_SESSION = 'segue_root_rt';

/**
 * Optimistic auth gate: bounce visitors without a session cookie to /login.
 * /platform is the root console and needs the root session; everything else a workspace session.
 * The API remains the source of truth — an expired session is handled client-side.
 */
export function proxy(request: NextRequest) {
  const isPlatform = request.nextUrl.pathname.startsWith('/platform');
  if (request.cookies.has(isPlatform ? ROOT_SESSION : WORKSPACE_SESSION)) return NextResponse.next();
  // A root without an open workspace lands on its console instead of the login page.
  if (!isPlatform && request.cookies.has(ROOT_SESSION)) return NextResponse.redirect(new URL('/platform', request.url));

  const url = new URL('/login', request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== '/') url.searchParams.set('next', next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|login|careers|.*\\..*).*)'],
};
