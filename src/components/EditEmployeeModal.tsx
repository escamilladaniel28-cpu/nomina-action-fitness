"use client";

import React, { useState } from "react";
import {
  X,
  Pencil,
  Building2,
  DollarSign,
  User,
  CreditCard,
  Briefcase,
  Power,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MapPin,
  KeyRound,
  Mail,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface LocationItem {
  id: string;
  name: string;
  costCenterCode: string;
}

interface EditEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedEmp?: any) => void;
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    email?: string | null;
    user?: { email?: string | null; status?: string } | null;
    role: string;
    baseSalary: number;
    locationId?: string | null;
    location?: LocationItem | null;
    isActive?: boolean;
  };
  locations: LocationItem[];
}

export default function EditEmployeeModal({
  isOpen,
  onClose,
  onSuccess,
  employee,
  locations,
}: EditEmployeeModalProps) {
  const toast = useToast();
  const [name, setName] = useState<string>(employee.name);
  const [documentNumber, setDocumentNumber] = useState<string>(employee.documentNumber);
  const [email, setEmail] = useState<string>(employee.email || employee.user?.email || "");
  const [role, setRole] = useState<"COACH" | "COACH_PRO">(
    employee.role === "COACH_PRO" ? "COACH_PRO" : "COACH"
  );
  const [baseSalary, setBaseSalary] = useState<string>(String(employee.baseSalary));
  const [locationId, setLocationId] = useState<string>(
    employee.locationId || employee.location?.id || (locations[0]?.id ?? "")
  );
  const [isActive, setIsActive] = useState<boolean>(employee.isActive ?? true);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleResetPassword = async () => {
    const confirmReset = window.confirm(
      `¿Estás seguro de restablecer la contraseña de ${employee.name}? Su nueva contraseña será su número de cédula (${employee.documentNumber}).`
    );
    if (!confirmReset) return;

    setResetLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/admin/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetPassword: true }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Ocurrió un error al restablecer la contraseña, intenta de nuevo");
      }

      toast.success("¡Contraseña restablecida exitosamente!");
      setSuccessMsg(json.message || "Contraseña restablecida a la cédula del colaborador");
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      setError(msg);
      toast.error(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!name.trim()) {
      setError("El nombre completo es obligatorio");
      setLoading(false);
      return;
    }

    if (!documentNumber.trim()) {
      setError("El número de cédula es obligatorio");
      setLoading(false);
      return;
    }

    const cleanSalaryStr = String(baseSalary).trim().replace(/\$/g, "").replace(/\s/g, "");
    const normalizedSalary = /^\d{1,3}(\.\d{3})+$/.test(cleanSalaryStr)
      ? cleanSalaryStr.replace(/\./g, "")
      : cleanSalaryStr.replace(/,/g, ".");
    const salaryNum = parseFloat(normalizedSalary);

    if (isNaN(salaryNum) || salaryNum <= 0) {
      setError("Por favor ingresa un salario base válido mayor a 0");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/admin/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          documentNumber: documentNumber.trim(),
          email: email.trim(),
          baseSalary: salaryNum,
          locationId: locationId || null,
          isActive,
          role,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Ocurrió un error al actualizar el colaborador, intenta de nuevo");
      }

      toast.success("¡Datos del colaborador actualizados!");
      onSuccess(json.employee);
      onClose();
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const cleanSalaryPreview = String(baseSalary).trim().replace(/\$/g, "").replace(/\s/g, "");
  const normalizedPreview = /^\d{1,3}(\.\d{3})+$/.test(cleanSalaryPreview)
    ? cleanSalaryPreview.replace(/\./g, "")
    : cleanSalaryPreview.replace(/,/g, ".");
  const currentSalaryNum = parseFloat(normalizedPreview) || 0;
  const hourlyRate = currentSalaryNum > 0 ? currentSalaryNum / 210 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95">
        {/* Cabecera */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white tracking-wide truncate">
                Editar Colaborador
              </h3>
              <p className="text-[10px] text-slate-400 truncate">
                Edición de Datos Personales, Salario, Sede y Seguridad
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold">{successMsg}</span>
            </div>
          )}

          {/* Nombre y Cédula en Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-500" />
                Nombre Completo *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-amber-500" />
                Cédula de Ciudadanía *
              </label>
              <input
                type="text"
                required
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
              />
            </div>
          </div>

          {/* Correo Electrónico */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-amber-500" />
              Correo Electrónico (Acceso al Sistema) *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colaborador@actionfitness.com"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
            />
          </div>

          {/* Cargo / Rol (Fase 1: COACH y COACH_PRO) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-amber-500" />
              Cargo / Rol del Colaborador *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "COACH" | "COACH_PRO")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs cursor-pointer"
            >
              <option value="COACH">COACH (Entrenador de Planta)</option>
              <option value="COACH_PRO">COACH PRO (Entrenador Personalizado / Master)</option>
              {/* Fase 2: ASEADOR y ASESOR */}
            </select>
          </div>

          {/* Salario Base Mensual */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>Salario Base Mensual (COP) *</span>
              <span className="text-[10px] font-bold text-blue-600 font-mono">
                Divisor 210 hrs: ${hourlyRate.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/hr
              </span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-bold">$</span>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="w-full pl-7 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
              />
            </div>
          </div>

          {/* Sede Principal */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Sede Principal de Trabajo *
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs cursor-pointer"
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} — Centro de Costos: {loc.costCenterCode}
                </option>
              ))}
            </select>
          </div>

          {/* Switch de Estado Activo / Inactivo */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Power className={`w-3.5 h-3.5 ${isActive ? "text-emerald-600" : "text-red-500"}`} />
                <span>Estado de Acceso: {isActive ? "Activo" : "Inactivo"}</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {isActive
                  ? "El colaborador puede iniciar sesión y registrar turnos."
                  : "Acceso revocado. El colaborador no podrá iniciar sesión."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isActive ? "bg-emerald-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  isActive ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Zona de Seguridad: Restablecer Contraseña */}
          <div className="p-3.5 bg-red-50/70 border border-red-200 rounded-xl space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <p className="text-xs font-bold text-red-950 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span>Seguridad de Acceso</span>
                </p>
                <p className="text-[10px] text-red-800 mt-0.5">
                  Restablece la contraseña a la cédula del colaborador ({employee.documentNumber}).
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetPassword}
                disabled={resetLoading || loading}
                className="w-full sm:w-auto px-3 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 text-center"
              >
                {resetLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Restableciendo...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Restablecer Contraseña</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 text-xs font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>Guardar Cambios</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
