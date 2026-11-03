"use client";

import React, { useState } from "react";
import { UserPlus, X, Users, CreditCard } from "lucide-react";
import { RoleValue } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";

interface NewEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEmployeeCreated: () => void;
}

export default function NewEmployeeModal({
  isOpen,
  onClose,
  onEmployeeCreated,
}: NewEmployeeModalProps) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [role, setRole] = useState<RoleValue>("COACH");
  const [baseSalary, setBaseSalary] = useState("1750000");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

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
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          documentNumber: documentNumber.trim() || "1000000000",
          role,
          baseSalary: salaryNum,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ocurrió un error al crear el colaborador, intenta de nuevo");
      }

      toast.success("¡Colaborador creado exitosamente!");
      setName("");
      setDocumentNumber("");
      onEmployeeCreated();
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-xl w-[95vw] sm:w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="font-bold text-sm truncate">Registrar Nuevo Colaborador</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre Completo *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Laura Sofía Ortiz"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-slate-400" />
              Número de Cédula *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. 1045892301"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rol del Colaborador *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as RoleValue)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium cursor-pointer"
            >
              <option value="COACH">COACH (Entrenador)</option>
              <option value="COACH_PRO">COACH PRO (Entrenador Especializado)</option>
              {/* Fase 2: ASEADOR y ASESOR */}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Salario Base Mensual (COP) *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {loading ? "Guardando..." : "Guardar Colaborador"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
