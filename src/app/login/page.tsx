"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  X,
  Loader2,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  // Estados del formulario principal
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el Modal de Verificación de Seguridad (Admin)
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [pin, setPin] = useState<string>("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState<boolean>(false);

  // Referencia para auto-focus en el PIN del Modal
  const pinInputRef = useRef<HTMLInputElement>(null);

  // Bloqueo de scroll cuando el modal de seguridad está abierto
  useEffect(() => {
    if (isPinModalOpen) {
      document.body.style.overflow = "hidden";
      const timer = setTimeout(() => {
        pinInputRef.current?.focus();
      }, 60);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = "unset";
      };
    } else {
      document.body.style.overflow = "unset";
    }
  }, [isPinModalOpen]);

  // Disparador del botón de acceso rápido de Admin
  const handleOpenAdminModal = () => {
    setEmail("admin@actionfitness.com");
    setPassword("admin123");
    setIsPinModalOpen(true);
    setPin("");
    setPinError(null);
  };

  // Disparador de acceso rápido para Empleado Coach
  const handleCoachAutoLogin = async () => {
    setEmail("coach.juan@actionfitness.com");
    setPassword("empleado123");
    setError(null);
    setLoading(true);

    try {
      const res = await signIn("credentials", {
        email: "coach.juan@actionfitness.com",
        password: "empleado123",
        redirect: false,
        callbackUrl: "/",
      });

      if (res?.error) {
        setError("Error al iniciar sesión como Empleado. Verifica las credenciales.");
        setLoading(false);
      } else {
        window.location.href = "/";
      }
    } catch (err: any) {
      setError(err?.message || "Error al iniciar sesión como Empleado");
      setLoading(false);
    }
  };

  // Validación y Login del PIN en el Modal de Seguridad
  const handleVerifyPinAndLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPinError(null);

    const validAdminPin = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2828").replace(/['"]/g, "").trim();

    if (pin.trim() !== validAdminPin) {
      setPinError("Código inválido. Intenta de nuevo.");
      setPin("");
      pinInputRef.current?.focus();
      return;
    }

    // Código PIN correcto: activar animación de verificación y autenticar
    setIsVerifyingPin(true);
    setEmail("admin@actionfitness.com");
    setPassword("admin123");

    try {
      const res = await signIn("credentials", {
        email: "admin@actionfitness.com",
        password: "admin123",
        pin: validAdminPin,
        redirect: false,
        callbackUrl: "/admin",
      });

      if (res?.error) {
        setPinError("Error de autenticación: " + res.error);
        setIsVerifyingPin(false);
      } else {
        // Redirección directa y segura al panel de administrador
        window.location.href = "/admin";
      }
    } catch (err: any) {
      setPinError(err?.message || "Error al autenticar como Administrador");
      setIsVerifyingPin(false);
    }
  };

  // Envío tradicional del formulario manual
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const isAdmin = email.toLowerCase().trim() === "admin@actionfitness.com";

    // Si el usuario escribió el correo de admin a mano en el form, abrir el modal de verificación de PIN
    if (isAdmin) {
      setLoading(false);
      handleOpenAdminModal();
      return;
    }

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl,
      });

      if (res?.error) {
        setError(res.error === "CredentialsSignin" ? "Credenciales inválidas" : res.error);
        setLoading(false);
      } else {
        window.location.href = callbackUrl;
      }
    } catch (err: any) {
      setError(err?.message || "Ocurrió un error al iniciar sesión");
      setLoading(false);
    }
  };

  return (
    <>
      <div className="w-full max-w-md space-y-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Logo y Encabezado */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-slate-950 font-black text-2xl flex items-center justify-center mx-auto shadow-xl shadow-amber-500/20">
            AF
          </div>
          <h1 className="text-2xl font-black text-white tracking-wider">
            ACTION FITNESS
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            Sede Viva Barranquilla • Sistema de Control y Nómina
          </p>
        </div>

        {/* Tarjeta de Login */}
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5 border border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Iniciar Sesión
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ingresa tus credenciales autorizadas
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Input Controlado Correo o Cédula */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                Correo o Cédula
              </label>
              <input
                id="email"
                name="email"
                type="text"
                required
                autoComplete="username"
                placeholder="correo@actionfitness.com o Cédula"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
              />
            </div>

            {/* Input Controlado Contraseña */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-sm rounded-xl shadow-md shadow-blue-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? "Verificando..." : "Ingresar al Sistema"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Caja de Cuentas Demo Rápidas */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block text-center">
              Acceso Rápido de Prueba (Demo)
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {/* Botón Admin: Abre el Modal de Seguridad */}
              <button
                type="button"
                id="btn-demo-admin"
                onClick={handleOpenAdminModal}
                className="p-3 bg-amber-50 hover:bg-amber-100/90 border border-amber-300 rounded-xl text-left transition-all cursor-pointer shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 font-bold text-amber-900">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    <span>Admin / Gerente</span>
                  </div>
                  <Lock className="w-3 h-3 text-amber-500 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-[10px] text-amber-800 mt-1 font-mono truncate font-medium">
                  admin@actionfitness.com
                </p>
                <p className="text-[10px] text-amber-900 font-mono mt-0.5 font-bold">
                  Clave: admin123 | PIN: 2828
                </p>
              </button>

              {/* Botón Empleado: Login directo */}
              <button
                type="button"
                id="btn-demo-coach"
                onClick={handleCoachAutoLogin}
                className="p-3 bg-blue-50 hover:bg-blue-100/90 border border-blue-200 rounded-xl text-left transition-all cursor-pointer shadow-xs"
              >
                <div className="flex items-center gap-1 font-bold text-blue-900">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>Empleado Coach</span>
                </div>
                <p className="text-[10px] text-blue-800 mt-1 font-mono truncate font-medium">
                  coach.juan@actionfitness.com
                </p>
                <p className="text-[10px] text-slate-600 font-mono mt-0.5 font-bold">
                  Clave: empleado123
                </p>
              </button>
            </div>
          </div>
        </div>

        <div className="text-center space-y-2">
          <p className="text-xs text-slate-400">
            ¿Eres nuevo colaborador de Action Fitness?{" "}
            <Link
              href="/register"
              className="text-amber-400 hover:text-amber-300 font-bold underline transition-colors"
            >
              Regístrate aquí
            </Link>
          </p>
          <p className="text-[11px] text-slate-500">
            Acceso protegido con cifrado de contraseñas y PIN de 2FA (NextAuth.js &amp; Bcrypt)
          </p>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL DE VERIFICACIÓN DE SEGURIDAD (ADMIN 2FA)          */}
      {/* ======================================================== */}
      {isPinModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isVerifyingPin) {
              setIsPinModalOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Cabecera del Modal */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-wide">
                    Verificación de Seguridad
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Acceso Administrativo • Sede Viva
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPinModalOpen(false)}
                disabled={isVerifyingPin}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo del Modal */}
            <form onSubmit={handleVerifyPinAndLogin} className="p-6 space-y-4">
              <div className="text-center space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-100 text-amber-900 border border-amber-300">
                  Doble Factor (2FA)
                </span>
                <p className="text-xs text-slate-600 font-medium">
                  Ingresa tu PIN gerencial de 4 dígitos para autorizar el acceso
                </p>
              </div>

              {/* Mensaje de Error en Rojo */}
              {pinError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span className="font-semibold">{pinError}</span>
                </div>
              )}

              {/* Input PIN Candado */}
              <div>
                <input
                  ref={pinInputRef}
                  id="modal-pin-input"
                  type="password"
                  required
                  autoFocus
                  maxLength={4}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  disabled={isVerifyingPin}
                  className="w-full py-3.5 px-4 bg-slate-50 border-2 border-amber-400 rounded-xl text-2xl font-black text-slate-900 text-center tracking-[0.5em] focus:outline-none focus:ring-4 focus:ring-amber-500/20 focus:border-amber-500 focus:bg-white shadow-inner transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-300 disabled:opacity-50"
                />
              </div>

              {/* Botones de Acción */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  disabled={isVerifyingPin}
                  className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isVerifyingPin || pin.length === 0}
                  className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-600/30 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isVerifyingPin ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Verificando...</span>
                    </>
                  ) : (
                    <span>Verificar</span>
                  )}
                </button>
              </div>

              <p className="text-[10px] text-slate-400 text-center font-mono pt-1">
                PIN de prueba gerencial: 2828
              </p>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <Suspense fallback={<div className="text-white text-xs">Cargando formulario...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
