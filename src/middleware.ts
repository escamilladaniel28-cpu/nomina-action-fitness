import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

// Limitador de tasa en memoria por IP para Edge/Middleware
const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // Ventana de 1 minuto
const RATE_LIMIT_MAX_ATTEMPTS = 5; // Máximo 5 intentos por minuto

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetInSec: number } {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  // Limpieza periódica para evitar fugas de memoria
  if (rateLimitMap.size > 5000) {
    for (const [k, v] of rateLimitMap.entries()) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
  }

  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS - 1, resetInSec: 60 };
  }

  if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const resetInSec = Math.ceil((record.resetAt - now) / 1000);
    return { allowed: false, remaining: 0, resetInSec };
  }

  record.count += 1;
  const resetInSec = Math.ceil((record.resetAt - now) / 1000);
  return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS - record.count, resetInSec };
}

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;
    const hasError = req.nextUrl.searchParams.has("error");

    // RATE LIMITING EN ENDPOINTS DE SEGURIDAD (/api/register y /api/auth)
    // Limita ataques de fuerza bruta al PIN de administrador o contraseñas
    if (
      (pathname.startsWith("/api/register") || pathname.startsWith("/api/auth")) &&
      req.method === "POST"
    ) {
      const forwardedFor = req.headers.get("x-forwarded-for");
      const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";
      const limit = checkRateLimit(ip);

      if (!limit.allowed) {
        return new NextResponse(
          JSON.stringify({
            error: `Demasiados intentos. Has superado el límite de seguridad (máximo 5 intentos por minuto). Por favor intenta de nuevo en ${limit.resetInSec} segundos.`,
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": String(limit.resetInSec),
            },
          }
        );
      }
    }

    // Si ya tiene sesión activa y navega a /login o /register
    if (pathname === "/login" || pathname === "/register") {
      if (hasError) {
        const response = NextResponse.next();
        response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
        response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
        return response;
      }

      if (token) {
        const dest = token.role === "ADMIN" ? "/admin" : "/";
        return NextResponse.redirect(new URL(dest, req.url));
      }
      return NextResponse.next();
    }

    // Si intenta acceder a /admin y NO es ADMIN, redirige al login con alerta y borra sesión
    if (pathname.startsWith("/admin")) {
      if (token?.role !== "ADMIN") {
        const url = new URL("/login", req.url);
        url.searchParams.set("callbackUrl", "/admin");
        url.searchParams.set("error", "AccessDenied");
        const response = NextResponse.redirect(url);
        response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
        response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
        return response;
      }
    }

    if (pathname.startsWith("/api/auth") || pathname.startsWith("/api/register")){
      return NextResponse.next();
    }
    
    // Protección estricta de rutas privadas: si no hay token, redirigir a /login
    if (!token) {
      const url = new URL("/login", req.url);
      if (pathname !== "/") {
        url.searchParams.set("callbackUrl", pathname);
      }
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const pathname = req.nextUrl.pathname;
        if (
          pathname === "/login" ||
          pathname === "/register" ||
          pathname.startsWith("/api/auth") ||
          pathname.startsWith("/api/register")
        ) {
          return true;
        }
        return !!token;
      },
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/login",
    "/register",
    "/api/register",
    "/api/auth/:path*",
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
