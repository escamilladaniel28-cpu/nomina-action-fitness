"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  User,
  CreditCard,
  Mail,
  Lock,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  Dumbbell,
  ShieldAlert,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [name, setName] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR">("COACH");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Redirigir si ya tiene sesión activa
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const destination = session.user.role === "ADMIN" ? "/admin" : "/";
      router.replace(destination);
    }
  }, [status, session, router]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl border border-slate-800 text-center space-y-3 animate-in fade-in">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700">Verificando sesión activa...</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          documentNumber: documentNumber.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
        }),
      });

      let data: any = {};
      const rawText = await res.text();
      try {
        data = JSON.parse(rawText);
      } catch (parseErr) {
        data = { error: `Error ${res.status}: ${rawText.slice(0, 150)}` };
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || `Error del servidor (código ${res.status})`);
      }

      setSuccess(data.message || "Registro completado con éxito");
    } catch (err: any) {
      console.error("Error al registrarse:", err);
      setError(err?.message || "Ocurrió un error inesperado al registrarte");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-amber-500 selection:text-slate-950">
      <div className="w-full max-w-lg space-y-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Cabecera / Marca */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-slate-950 font-black text-2xl flex items-center justify-center mx-auto shadow-xl shadow-amber-500/20">
            <Dumbbell className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-wider">
              ACTION FITNESS
            </h1>
            <p className="text-xs font-semibold text-amber-400 tracking-widest uppercase">
              SEDE VIVA BARRANQUILLA • PORTAL DE COLABORADORES
            </p>
          </div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Crea tu cuenta de colaborador para acceder al registro de turnos y desprendibles de nómina.
          </p>
        </div>

        {/* Tarjeta Principal */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-2xl border border-slate-800 relative overflow-hidden">
          {/* Barra decorativa superior */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />

          {/* Estado de Éxito */}
          {success ? (
            <div className="py-6 text-center space-y-4 animate-in fade-in">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">
                  ¡Solicitud Enviada con Éxito!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  {success}
                </p>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-left text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  Paso siguiente: Aprobación Gerencial
                </p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  La Gerencia revisará tu solicitud y activará tu cuenta en el sistema. Tu salario será asignado automáticamente según tu rol al ser aprobada tu cuenta. Una vez aprobada, podrás iniciar sesión con tu correo o tu cédula.
                </p>
              </div>

              <div className="pt-2">
                <Link
                  href="/login"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Ir al Inicio de Sesión</span>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Registro de Nuevo Empleado
                </span>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                  Aprobación Requerida
                </span>
              </div>

              {/* Mensaje de Error */}
              {error && (
                <div className="p-3.5 bg-red-50 border-2 border-red-300 text-red-800 rounded-xl text-xs flex items-start gap-2.5 animate-in fade-in shadow-xs">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 w-full">
                    <p className="font-bold text-red-900">No se pudo completar el registro:</p>
                    <p className="font-medium text-red-800 break-words leading-relaxed">{error}</p>
                  </div>
                </div>
              )}

              {/* Nombre Completo */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Milton Daniel Escamilla"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white shadow-xs"
                />
              </div>

              {/* Cédula y Cargo (2 Columnas) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Cédula de Ciudadanía */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    Cédula de Ciudadanía *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. 1127595941"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white shadow-xs"
                  />
                </div>

                {/* Cargo / Rol */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    Cargo / Rol *
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as "COACH" | "COACH_PRO")
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white shadow-xs cursor-pointer"
                  >
                    <option value="COACH">COACH (Entrenador de Planta)</option>
                    <option value="COACH_PRO">COACH PRO (Entrenador Personalizado / Master)</option>
                    {/* Fase 2: ASESOR y ASEADOR */}
                  </select>
                </div>
              </div>

              {/* Correo Electrónico */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  Correo Electrónico *
                </label>
                <input
                  type="email"
                  required
                  placeholder="tu.correo@actionfitness.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white shadow-xs"
                />
              </div>

              {/* Contraseña */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  Contraseña de Acceso *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Mínimo 6 caracteres"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white shadow-xs"
                />
              </div>

              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                💡 <strong>Nota sobre el Salario:</strong> Tu salario será asignado automáticamente según tu rol al ser aprobada tu cuenta.
              </div>

              {/* Botón de Envío */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando Solicitud...</span>
                  </>
                ) : (
                  <span>Registrarme y Solicitar Aprobación</span>
                )}
              </button>

              <div className="pt-2 text-center border-t border-slate-100">
                <Link
                  href="/login"
                  className="text-xs text-slate-500 hover:text-slate-800 font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>¿Ya tienes cuenta? Inicia sesión aquí</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
