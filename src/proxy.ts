import { NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  // Overwrite untrusted input on every page/action request. No database work here.
  headers.delete('x-dsmenu-restaurant');
  let pathname = request.nextUrl.pathname;
  try { pathname = decodeURIComponent(pathname); } catch { /* Invalid paths remain unscoped. */ }
  const slug = /^\/r\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(pathname)?.[1];
  if (slug && slug.length <= 80) headers.set('x-dsmenu-restaurant', slug);
  return NextResponse.next({ request: { headers } });
}
export const config = { matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'] };
