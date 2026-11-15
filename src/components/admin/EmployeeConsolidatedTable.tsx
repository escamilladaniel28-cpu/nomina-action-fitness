"use client";

import React, { useState } from "react";
import {
  Clock,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ReceiptText,
  X,
  Lock,
  Pencil,
  Trash2,
  Eye,
} from "lucide-react";
import { EmployeeMetric } from "@/types/admin";

interface EmployeeConsolidatedTableProps {
  displayData: EmployeeMetric[];
  totalEmployeesCount: number;
  loading: boolean;
  searchQuery: string;
  onClearSearch: () => void;
  monthLabel: string;
  totalHorasMes: number;
  totalHorasExtrasMes: number;
  totalHorasFestivasMes: number;
  totalNominaMes: number;
  onSelectEmployeeProfile: (employee: EmployeeMetric["employee"]) => void;
  onGeneratePaySlip: (item: EmployeeMetric) => void;
  onEditEmployee: (employee: EmployeeMetric["employee"]) => void;
  onEditWorkLog: (log: any, employee: EmployeeMetric["employee"]) => void;
  onDeleteWorkLog: (logId: string) => void;
}

export default function EmployeeConsolidatedTable({
  displayData,
  totalEmployeesCount,
  loading,
  searchQuery,
  onClearSearch,
  monthLabel,
  totalHorasMes,
  totalHorasExtrasMes,
  totalHorasFestivasMes,
  totalNominaMes,
  onSelectEmployeeProfile,
  onGeneratePaySlip,
  onEditEmployee,
  onEditWorkLog,
  onDeleteWorkLog,
}: EmployeeConsolidatedTableProps) {
  const [expandedEmployeeId, setExpandedEmployeeId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedEmployeeId((prev) => (prev === id ? null : id));
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "COACH_PRO":
        return "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs";
      case "COACH":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "ASEADOR":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "ASESOR":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide">
              Consolidado por Colaborador ({monthLabel})
            </h2>
            {searchQuery && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                {displayData.length} de {totalEmployeesCount} encontrados
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Haz clic en una fila para ver el desglose diario o pulsa &quot;Generar Desprendible&quot; para liquidar
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">
          Cargando consolidado del personal...
        </div>
      ) : displayData.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400 space-y-3">
          {searchQuery ? (
            <>
              <p className="font-semibold text-slate-700 text-sm">
                No se encontraron colaboradores que coincidan con &quot;{searchQuery}&quot;.
              </p>
              <p className="text-slate-400">Verifica el nombre o número de cédula ingresado.</p>
              <button
                onClick={onClearSearch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Limpiar búsqueda
              </button>
            </>
          ) : (
            <p>No hay empleados con el filtro seleccionado en la base de datos.</p>
          )}
        </div>
      ) : (
        <>
          {/* Vista Móvil (Cards) */}
          <div className="block md:hidden divide-y divide-slate-100">
            {displayData.map((item) => {
              const isExpanded = expandedEmployeeId === item.employee.id;
              const itemLogs = item.workLogs || [];
              const totalPaymentCalculated = Math.round(itemLogs.reduce((acc, log) => acc + (log.totalPayment || 0), 0));
              const totalHoursCalculated = Math.round(itemLogs.reduce((acc, log) => acc + (log.hoursWorked || 0), 0) * 100) / 100;

              return (
                <div key={item.employee.id} className="p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 text-sm truncate">{item.employee.name}</span>
                        {item.employee.isActive === false && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-red-100 text-red-800 border border-red-200">
                            INACTIVO
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        C.C. {item.employee.documentNumber || "N/A"} •{" "}
                        <span className={`inline-block px-1.5 py-0.2 rounded border text-[9px] font-bold ${getRoleBadge(item.employee.role)}`}>
                          {item.employee.role}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Liquidado</span>
                      <span className="text-base font-black text-emerald-600 font-mono">
                        ${totalPaymentCalculated.toLocaleString("es-CO")}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-0.5">COP</span>
                    </div>
                  </div>

                  {/* Métricas Compactas */}
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Turnos</span>
                      <span className="font-bold text-slate-800">{itemLogs.length}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Horas</span>
                      <span className="font-bold text-slate-800">{totalHoursCalculated} hrs</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Básico Mes</span>
                      <span className="font-bold text-slate-800">${(item.employee.baseSalary / 1000).toFixed(0)}k</span>
                    </div>
                  </div>

                  {/* Botones de Acción */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectEmployeeProfile(item.employee)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Detalle</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onGeneratePaySlip(item)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer"
                    >
                      <ReceiptText className="w-4 h-4" />
                      <span>Desprendible</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditEmployee(item.employee)}
                      className="min-w-[44px] min-h-[44px] p-2.5 flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-xl transition-all cursor-pointer border border-slate-300 shrink-0"
                      title="Editar colaborador"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(item.employee.id)}
                      className="min-w-[44px] min-h-[44px] p-2.5 flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-xl transition-all cursor-pointer border border-slate-300 shrink-0"
                      title={isExpanded ? "Ocultar turnos" : "Ver turnos"}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-blue-600" /> : <ChevronDown className="w-4 h-4 text-slate-600" />}
                    </button>
                  </div>

                  {/* Subdetalle diario expandible en móvil */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span>TURNOS REGISTRADOS ({itemLogs.length})</span>
                        <span className="text-emerald-700 font-mono">${totalPaymentCalculated.toLocaleString("es-CO")} COP</span>
                      </div>
                      {item.workLogs.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No hay turnos registrados en este período.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {item.workLogs.map((log) => (
                            <div key={log.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-900 block">
                                  {new Date(log.date).toLocaleDateString("es-CO", { timeZone: "UTC", month: "short", day: "numeric" })}
                                </span>
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {log.shiftType} {log.isHoliday ? "• Festivo" : ""} • {log.hoursWorked}h
                                </span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-bold text-slate-900 font-mono block">
                                  ${log.totalPayment.toLocaleString("es-CO")}
                                </span>
                                {!log.isClosed && (
                                  <div className="flex items-center justify-end gap-1 mt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => onEditWorkLog(log, item.employee)}
                                      className="p-1 text-slate-400 hover:text-amber-600 rounded"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteWorkLog(log.id)}
                                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Vista de Escritorio (Tabla Completa) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[11px] font-bold border-b border-slate-700">
                <tr>
                  <th className="py-3.5 px-4">Colaborador</th>
                  <th className="py-3.5 px-3 hidden sm:table-cell">Cédula</th>
                  <th className="py-3.5 px-3 hidden md:table-cell">Rol</th>
                  <th className="py-3.5 px-3 text-right hidden lg:table-cell">Salario Base</th>
                  <th className="py-3.5 px-3 text-center hidden sm:table-cell">Turnos</th>
                  <th className="py-3.5 px-3 text-right hidden md:table-cell">Total Horas</th>
                  <th className="py-3.5 px-3 text-right hidden lg:table-cell">HED (Extras)</th>
                  <th className="py-3.5 px-3 text-right hidden xl:table-cell">Festivo (1.90x)</th>
                  <th className="py-3.5 px-4 text-right">Total Liquidado</th>
                  <th className="py-3.5 px-4 text-center">Gestión y Acciones</th>
                  <th className="py-3.5 px-3 text-center">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {displayData.map((item) => {
                  const isExpanded = expandedEmployeeId === item.employee.id;
                  const itemLogs = item.workLogs || [];
                  const totalPaymentCalculated = Math.round(itemLogs.reduce((acc, log) => acc + (log.totalPayment || 0), 0));
                  const totalHoursCalculated = Math.round(itemLogs.reduce((acc, log) => acc + (log.hoursWorked || 0), 0) * 100) / 100;

                  return (
                    <React.Fragment key={item.employee.id}>
                      <tr
                        onClick={() => toggleExpand(item.employee.id)}
                        className={`cursor-pointer transition-colors ${
                          isExpanded ? "bg-blue-50/60" : "odd:bg-white even:bg-slate-50/60 hover:bg-amber-50/30"
                        }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-sm">
                              {item.employee.name}
                            </span>
                            {item.employee.isActive === false && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-red-100 text-red-800 border border-red-200">
                                INACTIVO
                              </span>
                            )}
                          </div>
                          <div className="sm:hidden text-[10px] text-slate-400 font-mono mt-0.5">
                            CC: {item.employee.documentNumber || "N/A"} • {itemLogs.length} turnos
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 hidden sm:table-cell">
                          {item.employee.documentNumber || "N/A"}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap hidden md:table-cell">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getRoleBadge(
                              item.employee.role
                            )}`}
                          >
                            {item.employee.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap text-slate-600 font-mono hidden lg:table-cell">
                          ${item.employee.baseSalary.toLocaleString("es-CO")}
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap hidden sm:table-cell">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {itemLogs.length} turnos
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-bold text-slate-900 hidden md:table-cell">
                          {totalHoursCalculated} hrs
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold hidden lg:table-cell">
                          {item.metrics.totalOvertimeHours > 0 ? (
                            <span className="text-amber-600 font-bold">
                              {item.metrics.totalOvertimeHours} hrs
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold hidden xl:table-cell">
                          {item.metrics.totalHolidayHours > 0 ? (
                            <span className="text-orange-600 font-bold">
                              {item.metrics.totalHolidayHours} hrs
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                          <span className="font-black text-slate-900 text-sm">
                            ${totalPaymentCalculated.toLocaleString("es-CO")}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1">COP</span>
                        </td>

                        {/* Botones de Acción */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectEmployeeProfile(item.employee);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                              title="Ver Perfil 360°, turnos y horas del colaborador"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver Detalle</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onGeneratePaySlip(item);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                            >
                              <ReceiptText className="w-3.5 h-3.5" />
                              <span>Desprendible</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditEmployee(item.employee);
                              }}
                              className="p-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 hover:text-slate-900 rounded-xl transition-all cursor-pointer border border-slate-300"
                              title="Editar colaborador, salario, sede y acceso"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-blue-600" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Detalle Diario Desplegable */}
                      {isExpanded && (
                        <tr className="bg-slate-50 border-y-2 border-blue-200">
                          <td colSpan={11} className="p-4 sm:p-5">
                            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
                              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                                  Detalle Diario de Turnos — {item.employee.name} (C.C. {item.employee.documentNumber})
                                </h3>
                                <span className="text-xs text-slate-500">
                                  {item.workLogs.length} turno(s) en {monthLabel}
                                </span>
                              </div>

                              {item.workLogs.length === 0 ? (
                                <p className="text-xs text-slate-400 italic py-3 text-center">
                                  No se encontraron turnos registrados para este empleado en {monthLabel}.
                                </p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-[11px] text-slate-600">
                                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                      <tr>
                                        <th className="py-2.5 px-3">Fecha</th>
                                        <th className="py-2.5 px-3">Turno</th>
                                        <th className="py-2.5 px-3 hidden sm:table-cell">Horario Real</th>
                                        <th className="py-2.5 px-3 text-right">Horas</th>
                                        <th className="py-2.5 px-3 text-center hidden md:table-cell">Festivo</th>
                                        <th className="py-2.5 px-3 text-right">Liquidación</th>
                                        <th className="py-2.5 px-3 hidden lg:table-cell">Autorizado Por</th>
                                        <th className="py-2.5 px-3 text-center">Acciones</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {item.workLogs.map((log) => {
                                        const isPartido = log.shiftType === "PARTIDO";

                                        return (
                                          <tr key={log.id} className="hover:bg-slate-50">
                                            <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                              {new Date(log.date).toLocaleDateString("es-CO", {
                                                timeZone: "UTC",
                                                year: "numeric",
                                                month: "short",
                                                day: "numeric",
                                              })}
                                            </td>
                                            <td className="py-2 px-3 whitespace-nowrap">
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border">
                                                {log.shiftType}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px] hidden sm:table-cell">
                                              {isPartido ? (
                                                <span>{log.startTime1}-{log.endTime1} / {log.startTime2}-{log.endTime2}</span>
                                              ) : (
                                                <span>{log.startTime1} a {log.endTime1}</span>
                                              )}
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap font-semibold">
                                              {log.hoursWorked} hrs
                                            </td>
                                            <td className="py-2 px-3 text-center hidden md:table-cell">
                                              {log.isHoliday ? (
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                  SÍ (1.90x)
                                                </span>
                                              ) : (
                                                <span className="text-slate-400">NO</span>
                                              )}
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                                              ${log.totalPayment.toLocaleString("es-CO")} COP
                                            </td>
                                            <td className="py-2 px-3 whitespace-nowrap text-slate-700 hidden lg:table-cell">
                                              <div className="flex items-center gap-1 text-[11px]">
                                                <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                                <span>{log.authorizedBy}</span>
                                              </div>
                                            </td>
                                            <td className="py-2 px-3 text-center whitespace-nowrap">
                                              <div className="flex items-center justify-center gap-1.5">
                                                {log.isClosed ? (
                                                  <span
                                                    className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-800 rounded-lg text-[10px] font-bold border border-amber-200 cursor-not-allowed"
                                                    title="Quincena cerrada: este turno está bloqueado contra modificaciones"
                                                  >
                                                    <Lock className="w-3 h-3 text-amber-600" />
                                                    Quincena cerrada
                                                  </span>
                                                ) : (
                                                  <>
                                                    <button
                                                      type="button"
                                                      onClick={() => onEditWorkLog(log, item.employee)}
                                                      title="Editar turno (Horario, Sede, Turno)"
                                                      className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg transition-colors cursor-pointer border border-amber-200"
                                                    >
                                                      <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => onDeleteWorkLog(log.id)}
                                                      title="Eliminar turno"
                                                      className="p-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-500 rounded-lg transition-colors cursor-pointer border border-slate-200"
                                                    >
                                                      <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                  </>
                                                )}
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                    <tfoot className="bg-slate-100 font-bold text-slate-900">
                                      <tr>
                                        <td colSpan={3} className="py-2.5 px-3 text-right uppercase text-[10px]">
                                          Subtotal Colaborador:
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-black">
                                          {totalHoursCalculated} hrs
                                        </td>
                                        <td></td>
                                        <td className="py-2.5 px-3 text-right text-emerald-700 font-black font-mono">
                                          ${totalPaymentCalculated.toLocaleString("es-CO")} COP
                                        </td>
                                        <td colSpan={2}></td>
                                      </tr>
                                    </tfoot>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-right uppercase text-[11px]">
                    TOTAL CONSOLIDADO DEL MES:
                  </td>
                  <td className="py-3 px-3 text-right text-slate-900 font-black">
                    {Math.round(totalHorasMes * 100) / 100} hrs
                  </td>
                  <td className="py-3 px-3 text-right text-amber-700 font-black">
                    {Math.round(totalHorasExtrasMes * 100) / 100} hrs
                  </td>
                  <td className="py-3 px-3 text-right text-orange-700 font-black">
                    {Math.round(totalHorasFestivasMes * 100) / 100} hrs
                  </td>
                  <td className="py-3 px-4 text-right text-emerald-700 text-sm font-black font-mono">
                    ${totalNominaMes.toLocaleString("es-CO")} COP
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
