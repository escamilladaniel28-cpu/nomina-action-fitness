import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;
    const hasError = req.nextUrl.searchParams.has("error");

    // Si ya tiene sesión activa y navega a /login o /register
    if (pathname === "/login" || pathname === "/register") {
      // Si llega con parámetro de error (ej: AccessDenied),
      // forzamos la eliminación de cookies de sesión para que empiece limpio
      if (hasError) {
        const response = NextResponse.next();
        response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
        response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
        return response;
      }

      // Si tiene token válido y entra normalmente a login/register, redirigir a su panel correspondiente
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

    // Protección estricta de rutas: si no hay token en cualquier ruta privada (incluyendo la raíz /), redirigir inmediatamente a /login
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
        // Permitir rutas públicas sin sesión (login y register pasan por la función middleware)
        if (
          pathname === "/login" ||
          pathname === "/register" ||
          pathname.startsWith("/api/auth") ||
          pathname.startsWith("/api/register")
        ) {
          return true;
        }
        return !!token; // Requiere sesión para cualquier ruta protegida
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
    /*
     * Aplica a todas las rutas excepto api internas, recursos estáticos y favicon
     */
    "/((?!api/auth|api/register|_next/static|_next/image|favicon.ico).*)",
  ],
};
