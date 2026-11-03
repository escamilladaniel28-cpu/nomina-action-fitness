"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  CreditCard,
  Mail,
  DollarSign,
  Briefcase,
  Calendar,
  Loader2,
  X,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SMMLV_2026, getBaseSalaryByRole } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";

interface PendingUser {
  id: string;
  email: string;
  status: string;
  createdAt: string;
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    role: string;
    baseSalary: number;
  } | null;
}

interface PendingRequestsViewProps {
  onApprovalSuccess?: () => void;
}

export default function PendingRequestsView({
  onApprovalSuccess,
}: PendingRequestsViewProps) {
  const toast = useToast();
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal de Confirmación de Aprobación (Sin digitación manual de salario)
  const [selectedUserForApproval, setSelectedUserForApproval] =
    useState<PendingUser | null>(null);
  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const fetchPending = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/pending-users");
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Error al consultar solicitudes");
      }
      setPendingUsers(json.users || []);
    } catch (err: any) {
      setError(err?.message || "Error al cargar solicitudes pendientes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (user: PendingUser) => {
    setApprovingUserId(user.id);
    try {
      const res = await fetch("/api/admin/approve-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Ocurrió un error al aprobar colaborador, intenta de nuevo");
      }

      toast.success("¡Colaborador aprobado!");
      setFeedback({
        type: "success",
        message: json.message || `¡Colaborador ${user.employee?.name} aprobado exitosamente!`,
      });

      setSelectedUserForApproval(null);
      await fetchPending();
      if (onApprovalSuccess) {
        onApprovalSuccess();
      }
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      toast.error(msg);
    } finally {
      setApprovingUserId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado de la Sección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Solicitudes Pendientes de Registro
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
              {pendingUsers.length} Pendientes de Aprobación
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Colaboradores que se han auto-registrado en el portal. El salario base se calcula automáticamente según su rol.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPending}
          className="text-xs font-bold text-blue-600 hover:text-blue-800 self-start sm:self-auto cursor-pointer"
        >
          Actualizar Lista
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-2 border font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-500 font-bold">Cargando solicitudes...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : pendingUsers.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ¡No hay solicitudes pendientes!
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Todos los colaboradores registrados en el portal han sido aprobados y cuentan con su cuenta activa.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Colaborador</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Cédula</th>
                  <th className="py-3 px-4 hidden md:table-cell">Correo Electrónico</th>
                  <th className="py-3 px-4">Cargo / Rol</th>
                  <th className="py-3 px-4 text-right hidden sm:table-cell">Salario Automático</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Fecha Solicitud</th>
                  <th className="py-3 px-4 text-center">Estado</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {pendingUsers.map((item) => {
                  const emp = item.employee;
                  const autoSalary =
                    emp?.baseSalary && emp.baseSalary > 0
                      ? emp.baseSalary
                      : getBaseSalaryByRole(emp?.role || "COACH");
                  const dateStr = new Date(item.createdAt).toLocaleDateString(
                    "es-CO",
                    {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  );
                  const isApproving = approvingUserId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center font-bold text-xs shrink-0">
                            {emp?.name.charAt(0) || "U"}
                          </div>
                          <div>
                            <span>{emp?.name || "Sin Perfil"}</span>
                            <div className="sm:hidden text-[10px] text-slate-400 font-mono mt-0.5">
                              CC: {emp?.documentNumber || "N/A"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 hidden sm:table-cell">
                        {emp?.documentNumber || "N/A"}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono hidden md:table-cell">
                        {item.email}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                            emp?.role === "COACH_PRO"
                              ? "bg-amber-100 text-amber-950 border-amber-300 shadow-xs"
                              : emp?.role === "COACH"
                              ? "bg-purple-100 text-purple-800 border-purple-200"
                              : "bg-slate-100 text-slate-800 border-slate-200"
                          }`}
                        >
                          {emp?.role || "COLABORADOR"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap hidden sm:table-cell">
                        <div className="font-mono font-bold text-emerald-700 text-xs">
                          ${autoSalary.toLocaleString("es-CO")} COP
                        </div>
                        <span className="text-[9px] text-slate-400 block font-normal">
                          Asignado por Rol
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-[11px] hidden lg:table-cell">
                        {dateStr}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold font-mono bg-amber-50 text-amber-800 border border-amber-300">
                          Pendiente de Aprobación
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedUserForApproval(item)}
                          disabled={isApproving}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-lg shadow-xs transition-all cursor-pointer disabled:opacity-50"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Aprobar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL DE CONFIRMACIÓN DE APROBACIÓN (SALARIO AUTOMÁTICO) */}
      {/* ======================================================== */}
      {selectedUserForApproval && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95">
            {/* Cabecera del Modal */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white tracking-wide truncate">
                    Confirmar Aprobación
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    Activación de acceso con salario asignado por rol
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUserForApproval(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Detalles y Confirmación */}
            <div className="p-6 space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Colaborador:</span>
                  <span className="font-bold text-slate-900">
                    {selectedUserForApproval.employee?.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Cédula:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {selectedUserForApproval.employee?.documentNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Cargo / Rol:</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                      selectedUserForApproval.employee?.role === "COACH_PRO"
                        ? "bg-amber-100 text-amber-950 border-amber-300 shadow-xs"
                        : selectedUserForApproval.employee?.role === "COACH"
                        ? "bg-purple-100 text-purple-800 border-purple-200"
                        : "bg-slate-200 text-slate-800 border-slate-300"
                    }`}
                  >
                    {selectedUserForApproval.employee?.role}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Correo:</span>
                  <span className="font-mono text-slate-600">
                    {selectedUserForApproval.email}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-slate-700 font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Salario Asignado por Rol:
                  </span>
                  <span className="font-mono font-black text-emerald-700 text-sm">
                    $
                    {(
                      selectedUserForApproval.employee?.baseSalary &&
                      selectedUserForApproval.employee.baseSalary > 0
                        ? selectedUserForApproval.employee.baseSalary
                        : getBaseSalaryByRole(
                            selectedUserForApproval.employee?.role || "COACH"
                          )
                    ).toLocaleString("es-CO")}{" "}
                    COP
                  </span>
                </div>
              </div>

              {/* Mensaje de Activación */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-left text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  Activación Directa
                </p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Al pulsar <strong>&quot;Aprobar y Activar&quot;</strong>, el estado del usuario cambiará a <strong>ACTIVE</strong> y el colaborador podrá iniciar sesión de inmediato con su correo o cédula. No necesitas digitar salarios manualmente.
                </p>
              </div>

              {/* Botones de Acción */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUserForApproval(null)}
                  disabled={approvingUserId !== null}
                  className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={() => handleApprove(selectedUserForApproval)}
                  disabled={approvingUserId !== null}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {approvingUserId === selectedUserForApproval.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Activando...</span>
                    </>
                  ) : (
                    <span>Aprobar y Activar</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
