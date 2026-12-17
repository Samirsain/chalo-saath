import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, adminToken } from '@/lib/admin-auth';

/** Every /admin page needs the admin cookie; without it, the password screen. */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/admin/login')) return;
  const token = await adminToken();
  if (token && request.cookies.get(ADMIN_COOKIE)?.value === token) return;
  return NextResponse.redirect(new URL('/admin/login', request.url));
}

export const config = { matcher: ['/admin/:path*'] };
