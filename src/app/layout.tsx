import type { Metadata } from "next";
import SessionProviderWrapper from "@/components/SessionProviderWrapper";
import { ToastProvider } from "@/components/ToastProvider";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Action Fitness • Nómina y Turnos Colombia",
  description: "Sistema de Control de Nómina, Horas Extras y Turnos para Action Fitness Sede Viva Barranquilla.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="bg-slate-50 overflow-x-hidden w-full">
      <body className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased overflow-x-hidden w-full">
        <SessionProviderWrapper>
          <ToastProvider>
            <Navbar />
            <div className="bg-slate-50 min-h-[calc(100vh-4rem)] overflow-x-hidden w-full">
              {children}
            </div>
          </ToastProvider>
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
