import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;

    // Si intenta acceder a /admin y NO es ADMIN, redirige al login con alerta
    if (pathname.startsWith("/admin")) {
      if (token?.role !== "ADMIN") {
        const url = new URL("/login", req.url);
        url.searchParams.set("callbackUrl", "/admin");
        url.searchParams.set("error", "AccessDenied");
        return NextResponse.redirect(url);
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const pathname = req.nextUrl.pathname;
        // Permitir rutas públicas sin sesión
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
    /*
     * Aplica protección a /admin y /
     * Excluye api/auth, api/register, login, register, archivos estáticos y favicon
     */
    "/((?!api/auth|api/register|_next/static|_next/image|favicon.ico|login|register).*)",
  ],
};
