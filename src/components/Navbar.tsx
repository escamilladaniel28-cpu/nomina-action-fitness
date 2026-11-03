"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { LogOut, User, ShieldCheck, Briefcase, Calendar, KeyRound, ChevronDown } from "lucide-react";
import ChangePasswordModal from "./ChangePasswordModal";

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }
    if (isUserMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isUserMenuOpen]);

  // En las pantallas de login y registro no se debe renderizar el Navbar
  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo Action Fitness */}
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group shrink-0 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-base sm:text-lg shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform shrink-0">
            AF
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-sm sm:text-base font-black tracking-wider text-white truncate">
                ACTION FITNESS
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-400 border border-amber-400/30 shrink-0">
                SEDE VIVA BARRANQUILLA
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
              Control de Turnos y Trabajo Suplementario
            </p>
          </div>
        </Link>

        {/* Navegación y Perfil de Usuario */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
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
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-amber-500 hover:bg-amber-450 active:bg-amber-600 text-slate-950 rounded-xl text-xs font-black shadow-sm transition-all"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Modo Gerente</span>
                  <span className="sm:hidden">Gerente</span>
                </Link>
              )}

              {/* Menú Desplegable de Usuario (Avatar) */}
              <div className="relative pl-2 border-l border-slate-800" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer focus:outline-none"
                  title="Menú de cuenta"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400 shrink-0">
                    {isAdmin ? <ShieldCheck className="w-4 h-4 text-amber-400" /> : <User className="w-4 h-4 text-blue-400" />}
                  </div>
                  <div className="hidden md:block text-left text-xs">
                    <p className="font-bold text-slate-100 truncate max-w-[120px]">{user?.name || user?.email}</p>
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
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isUserMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Dropdown flotante */}
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-2.5 border-b border-slate-800">
                      <p className="text-xs font-bold text-white truncate">{user?.name || user?.email}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                      <div className="mt-1.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[9px] font-black ${
                            isAdmin
                              ? "bg-amber-400 text-slate-950"
                              : "bg-blue-600 text-white"
                          }`}
                        >
                          {isAdmin ? "Gerente" : "Colaborador"}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="sm:hidden w-full text-left flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span>Mis Turnos</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          setIsPasswordModalOpen(true);
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                        <span>Cambiar Contraseña</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          signOut({ callbackUrl: "/login" });
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-950/40 border-t border-slate-800 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Cerrar Sesión</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
