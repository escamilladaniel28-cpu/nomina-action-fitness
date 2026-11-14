"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus, X, Users, CreditCard } from "lucide-react";
import { EmployeeSchema, EmployeeFormData } from "@/lib/validations";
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

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormData>({
    resolver: zodResolver(EmployeeSchema),
    defaultValues: {
      name: "",
      documentNumber: "",
      role: "COACH",
      baseSalary: 1750000,
    },
  });

  if (!isOpen) return null;

  const onSubmit = async (data: EmployeeFormData) => {
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          documentNumber: data.documentNumber.trim() || "1000000000",
          role: data.role,
          baseSalary: data.baseSalary,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Ocurrió un error al crear el colaborador, intenta de nuevo");
      }

      toast.success("¡Colaborador creado exitosamente!");
      reset();
      onEmployeeCreated();
      onClose();
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      toast.error(msg);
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
            className="text-slate-400 hover:text-white p-1 rounded-lg shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre Completo *
            </label>
            <input
              type="text"
              placeholder="Ej. Laura Sofía Ortiz"
              {...register("name")}
              className={`w-full px-3 py-2 bg-slate-50 border rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 font-medium ${
                errors.name ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:ring-blue-500"
              }`}
            />
            {errors.name && (
              <p className="text-red-500 text-[11px] mt-1 font-semibold">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-slate-400" />
              Número de Cédula *
            </label>
            <input
              type="text"
              placeholder="Ej. 1045892301"
              {...register("documentNumber")}
              className={`w-full px-3 py-2 bg-slate-50 border rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 font-medium ${
                errors.documentNumber ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:ring-blue-500"
              }`}
            />
            {errors.documentNumber && (
              <p className="text-red-500 text-[11px] mt-1 font-semibold">{errors.documentNumber.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rol del Colaborador *
            </label>
            <select
              {...register("role")}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium cursor-pointer"
            >
              <option value="COACH">COACH (Entrenador)</option>
              <option value="COACH_PRO">COACH PRO (Entrenador Especializado)</option>
            </select>
            {errors.role && (
              <p className="text-red-500 text-[11px] mt-1 font-semibold">{errors.role.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Salario Base Mensual (COP) *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              {...register("baseSalary", { valueAsNumber: true })}
              className={`w-full px-3 py-2 bg-slate-50 border rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 font-medium ${
                errors.baseSalary ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:ring-blue-500"
              }`}
            />
            {errors.baseSalary && (
              <p className="text-red-500 text-[11px] mt-1 font-semibold">{errors.baseSalary.message}</p>
            )}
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
              disabled={isSubmitting}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {isSubmitting ? "Guardando..." : "Guardar Colaborador"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
