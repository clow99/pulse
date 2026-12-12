import { getToken } from 'next-auth/jwt';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

const protectedPaths = [
  '/portfolio',
  '/projects',
  '/overview',
  '/pages',
  '/events',
  '/acquisition',
  '/technology',
  '/uptime',
  '/performance',
  '/insights',
  '/revenue',
  '/funnels',
  '/settings',
  '/onboarding',
];

const authPaths = ['/login', '/register'];

const secureCookie =
  process.env.AUTH_URL?.startsWith('https://') ??
  process.env.NEXTAUTH_URL?.startsWith('https://') ??
  false;

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    secureCookie,
  });
  const isAuthenticated = !!token;

  const isProtected = protectedPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL('/login', req.nextUrl.origin);
    const params = new URLSearchParams(req.nextUrl.search);
    params.delete('_rsc');
    loginUrl.searchParams.set('callbackUrl', params.size ? `${pathname}?${params}` : pathname);
    return NextResponse.redirect(loginUrl);
  }

  const isAuthPage = authPaths.some((p) => pathname.startsWith(p));
  if (isAuthPage && isAuthenticated) {
    return NextResponse.redirect(new URL('/portfolio', req.nextUrl.origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|\\.well-known|_next/static|_next/image|favicon.ico|t.js).*)',
  ],
};
