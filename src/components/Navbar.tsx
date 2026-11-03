"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { LogOut, User, ShieldCheck, Briefcase, Calendar, KeyRound } from "lucide-react";
import ChangePasswordModal from "./ChangePasswordModal";

export default function Navbar() {
  const { data: session, status } = useSession();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  if (status === "loading") {
    return (
      <header className="bg-slate-900 border-b-2 border-amber-500 text-white sticky top-0 z-40 shadow-md h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
            AF
          </div>
          <span className="text-base font-black tracking-wider">ACTION FITNESS</span>
        </div>
      </header>
    );
  }

  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  return (
    <header className="bg-slate-900 border-b-2 border-amber-500 text-white sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo Action Fitness */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-lg shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
            AF
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-black tracking-wider text-white">
                ACTION FITNESS
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-400 border border-amber-400/30">
                SEDE VIVA BARRANQUILLA
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Control de Turnos y Trabajo Suplementario
            </p>
          </div>
        </Link>

        {/* Navegación y Perfil de Usuario */}
        <div className="flex items-center gap-3">
          {session ? (
            <>
              <Link
                href="/"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Mis Turnos</span>
              </Link>

              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-450 active:bg-amber-600 text-slate-950 rounded-xl text-xs font-black shadow-sm transition-all"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Modo Gerente</span>
                </Link>
              )}

              {/* Badge del Usuario Logueado */}
              <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-800">
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400">
                  {isAdmin ? <ShieldCheck className="w-4 h-4 text-amber-400" /> : <User className="w-4 h-4 text-blue-400" />}
                </div>
                <div className="text-left text-xs">
                  <p className="font-bold text-slate-100 truncate max-w-[150px]">{user?.name || user?.email}</p>
                  <span
                    className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-black ${
                      isAdmin
                        ? "bg-amber-400 text-slate-950"
                        : "bg-blue-600 text-white"
                    }`}
                  >
                    {isAdmin ? "Gerente" : "Colaborador"}
                  </span>
                </div>
              </div>

              {/* Botón Cambiar Contraseña */}
              <button
                onClick={() => setIsPasswordModalOpen(true)}
                title="Cambiar Contraseña"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold border border-slate-700 transition-all cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Cambiar Contraseña</span>
              </button>

              {/* Botón Salir */}
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                title="Cerrar Sesión"
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 bg-slate-800 hover:bg-red-950/60 hover:text-red-400 text-slate-300 rounded-xl text-xs font-bold border border-slate-700 transition-all cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              Iniciar Sesión
            </Link>
          )}
        </div>
      </div>

      {/* Modal de Cambio de Contraseña */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </header>
  );
}
