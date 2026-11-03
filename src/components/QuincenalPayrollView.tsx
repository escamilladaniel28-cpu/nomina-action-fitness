"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Calendar,
  DollarSign,
  Users,
  Clock,
  Download,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Bus,
  FileText,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { calculateTransportAllowance } from "@/lib/calculations";
import PaySlipModal from "./PaySlipModal";

interface Employee {
  id: string;
  name: string;
  documentNumber: string;
  role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
  baseSalary: number;
}

interface WorkLog {
  id: string;
  employeeId: string;
  date: string;
  shiftType: string;
  startTime1: string;
  endTime1: string;
  startTime2?: string | null;
  endTime2?: string | null;
  authorizedBy: string;
  hoursWorked: number;
  isHoliday: boolean;
  isClosed?: boolean;
  totalPayment: number;
}

interface QuincenalPayrollViewProps {
  initialEmployees: Employee[];
  initialMonth: number;
  initialYear: number;
}

const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

const YEARS = [2025, 2026, 2027];

export default function QuincenalPayrollView({
  initialEmployees,
  initialMonth,
  initialYear,
}: QuincenalPayrollViewProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<"QUINCENA_1" | "QUINCENA_2">("QUINCENA_1");
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);

  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isClosed, setIsClosed] = useState<boolean>(false);
  const [closedInfo, setClosedInfo] = useState<{
    closedAt: string | null;
    closedByEmail: string | null;
    periodCode: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal individual de desprendible
  const [paySlipTarget, setPaySlipTarget] = useState<Employee | null>(null);

  const monthLabel = MONTHS.find((m) => m.value === selectedMonth)?.label || "Mes";
  const quincenaLabel =
    selectedPeriod === "QUINCENA_1"
      ? `Quincena 1 (01 al 15 de ${monthLabel} ${selectedYear})`
      : `Quincena 2 (16 al 30/31 de ${monthLabel} ${selectedYear})`;

  // Cargar datos de turnos y estado de la quincena
  const fetchQuincenaData = async () => {
    setLoading(true);
    setNotification(null);
    try {
      // 1. Obtener estado de cierre de la quincena
      const statusRes = await fetch(
        `/api/admin/close-period?year=${selectedYear}&month=${selectedMonth}&periodType=${selectedPeriod}`
      );
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setIsClosed(Boolean(statusData.isClosed));
        setClosedInfo({
          closedAt: statusData.closedAt,
          closedByEmail: statusData.closedByEmail,
          periodCode: statusData.periodCode,
        });
      }

      // 2. Obtener empleados actualizados
      const empRes = await fetch("/api/employees");
      if (empRes.ok) {
        const empData = await empRes.json();
        setEmployees(empData);
      }

      // 3. Obtener todos los turnos
      const logsRes = await fetch("/api/work-logs");
      if (logsRes.ok) {
        const allLogs: WorkLog[] = await logsRes.json();

        // Filtrar exclusivamente los de esta quincena y mes/año
        const isQ1 = selectedPeriod === "QUINCENA_1";
        const filtered = allLogs.filter((log) => {
          const d = new Date(log.date);
          const logYear = d.getUTCFullYear();
          const logMonth = d.getUTCMonth() + 1;
          const logDay = d.getUTCDate();

          if (logYear !== selectedYear || logMonth !== selectedMonth) return false;
          if (isQ1) {
            return logDay >= 1 && logDay <= 15;
          } else {
            return logDay >= 16 && logDay <= 31;
          }
        });

        setWorkLogs(filtered);
      }
    } catch (err: any) {
      console.error("Error fetching quincena data:", err);
      setNotification({ type: "error", message: "Error al cargar la nómina de la quincena" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuincenaData();
  }, [selectedPeriod, selectedMonth, selectedYear]);

  // Manejar Cierre / Reapertura de la Quincena
  const handleToggleCloseQuincena = async () => {
    const action = isClosed ? "REOPEN" : "CLOSE";
    const confirmMsg = isClosed
      ? `¿Estás seguro de REABRIR la ${quincenaLabel}? Los coordinadores y empleados podrán volver a modificar turnos.`
      : `¿Estás seguro de CERRAR y ARCHIVAR la ${quincenaLabel}? Todos los registros quedarán bloqueados y protegidos contra edición o eliminación.`;

    if (!confirm(confirmMsg)) return;

    setActionLoading(true);
    setNotification(null);

    try {
      const res = await fetch("/api/admin/close-period", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth,
          periodType: selectedPeriod,
          action,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Error al cambiar estado de la quincena");
      }

      setIsClosed(action === "CLOSE");
      setNotification({
        type: "success",
        message: resData.message || `Estado de la quincena actualizado correctamente.`,
      });
      fetchQuincenaData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  // Cálculos detallados por cada empleado para toda la empresa
  const payrollRows = useMemo(() => {
    return employees.map((emp) => {
      const empLogs = workLogs.filter((l) => l.employeeId === emp.id);

      const basicQuincenal = Math.round(emp.baseSalary / 2);
      const turnosCount = empLogs.length;
      const horasTurnos = Math.round(empLogs.reduce((acc, l) => acc + l.hoursWorked, 0) * 100) / 100;
      const pagoTurnos = Math.round(empLogs.reduce((acc, l) => acc + l.totalPayment, 0));

      // Regla contable de nómina: Auxilio de transporte completo por período de 15 días
      // (independientemente de descansos de ley) salvo faltas injustificadas
      const daysForTransport = 15;
      const transportCalc = calculateTransportAllowance(emp.baseSalary, daysForTransport);
      const auxTransporte = transportCalc.proportionalAllowance;

      const totalDevengado = basicQuincenal + pagoTurnos + auxTransporte;

      // Base IBC sin auxilio de transporte
      const ibcBase = Math.max(0, totalDevengado - auxTransporte);
      const deduccionSalud = Math.round(ibcBase * 0.04);
      const deduccionPension = Math.round(ibcBase * 0.04);
      const totalDeducciones = deduccionSalud + deduccionPension;
      const netoPagar = totalDevengado - totalDeducciones;

      return {
        emp,
        empLogs,
        basicQuincenal,
        turnosCount,
        horasTurnos,
        pagoTurnos,
        daysForTransport,
        transportCalc,
        auxTransporte,
        totalDevengado,
        deduccionSalud,
        deduccionPension,
        totalDeducciones,
        netoPagar,
      };
    });
  }, [employees, workLogs]);

  // Totales de la empresa
  const totals = useMemo(() => {
    return payrollRows.reduce(
      (acc, r) => ({
        totalNeto: acc.totalNeto + r.netoPagar,
        totalDevengado: acc.totalDevengado + r.totalDevengado,
        totalDeducciones: acc.totalDeducciones + r.totalDeducciones,
        totalTurnosPago: acc.totalTurnosPago + r.pagoTurnos,
        totalHoras: acc.totalHoras + r.horasTurnos,
        totalSalud: acc.totalSalud + r.deduccionSalud,
        totalPension: acc.totalPension + r.deduccionPension,
        totalTransporte: acc.totalTransporte + r.auxTransporte,
      }),
      {
        totalNeto: 0,
        totalDevengado: 0,
        totalDeducciones: 0,
        totalTurnosPago: 0,
        totalHoras: 0,
        totalSalud: 0,
        totalPension: 0,
        totalTransporte: 0,
      }
    );
  }, [payrollRows]);

  return (
    <div className="space-y-6">
      {/* Barra de Controles y Acciones Gerenciales */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
              Módulo Gerencial
            </span>
            <span className="text-xs text-slate-400">• Liquidación Consolidada</span>
          </div>
          <h2 className="text-xl font-black text-slate-900 mt-1">
            Generar Nómina Quincenal
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cálculo integral de todos los empleados de la sede Viva Barranquilla ({quincenaLabel})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Selector de Quincena, Mes y Año */}
          <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300 text-xs">
            <Calendar className="w-4 h-4 text-slate-400 ml-1.5" />
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as any)}
              className="bg-transparent px-2 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="QUINCENA_1">Quincena 1 (1 al 15)</option>
              <option value="QUINCENA_2">Quincena 2 (16 al 30/31)</option>
            </select>

            <span className="text-slate-300">|</span>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent px-2 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <span className="text-slate-300">|</span>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent px-2 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Botón Descargar Excel Multi-Pestaña */}
          <a
            href={`/api/admin/export-quincena-excel?year=${selectedYear}&month=${selectedMonth}&periodType=${selectedPeriod}`}
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Descargar Excel Multi-Pestaña</span>
          </a>

          {/* Botón Cerrar / Reabrir Quincena */}
          <button
            onClick={handleToggleCloseQuincena}
            disabled={actionLoading}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer ${
              isClosed
                ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                : "bg-slate-900 hover:bg-slate-800 text-white"
            }`}
          >
            {isClosed ? (
              <>
                <Unlock className="w-4 h-4 text-amber-700" />
                <span>{actionLoading ? "Procesando..." : "Reabrir Quincena"}</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-400" />
                <span>{actionLoading ? "Procesando..." : "Cerrar y Bloquear Quincena"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Notificación de Estado */}
      {notification && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-2.5 border font-semibold shadow-xs ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-red-50 text-red-900 border-red-200"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Banner de Estado de Cierre de la Quincena */}
      <div
        className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
          isClosed
            ? "bg-red-500/10 border-red-500/30 text-red-950 shadow-xs"
            : "bg-emerald-500/10 border-emerald-500/20 text-emerald-950"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
              isClosed
                ? "bg-red-600 text-white shadow-sm"
                : "bg-emerald-600 text-white shadow-sm"
            }`}
          >
            {isClosed ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
          </div>
          <div>
            <div className="font-bold text-sm flex items-center gap-2">
              <span>{isClosed ? "Quincena Cerrada y Auditada" : "Quincena Abierta para Registro"}</span>
              <span
                className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono font-black ${
                  isClosed
                    ? "bg-red-600 text-white shadow-xs"
                    : "bg-emerald-600 text-white shadow-xs"
                }`}
              >
                {isClosed ? "🔴 CERRADA Y PAGADA" : "🟢 EN CURSO (Abierta para edición)"}
              </span>
            </div>
            <div className="text-[11px] mt-0.5 space-y-1">
              {isClosed ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span>🔒 Registros blindados contra edición o eliminación (403 Forbidden).</span>
                  {closedInfo?.closedByEmail && (
                    <span className="bg-white/80 border border-red-300 px-2 py-0.5 rounded font-bold text-red-800">
                      👤 Auditor: {closedInfo.closedByEmail}
                      {closedInfo.closedAt && (
                        <> • {new Date(closedInfo.closedAt).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}</>
                      )}
                    </span>
                  )}
                </div>
              ) : (
                <p className="opacity-80">
                  La Gerente puede revisar la liquidación en vivo. Una vez validada, pulsa &quot;Cerrar y Bloquear Quincena&quot; para congelar el período y auditarlo.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="font-mono text-xs font-bold text-slate-700 bg-white/80 px-3 py-1 rounded-lg border border-slate-300">
            {workLogs.length} turnos registrados en el período
          </span>
        </div>
      </div>

      {/* 4 Tarjetas de Métricas de Nómina Quincenal de la Empresa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
              Total Nómina Quincena
            </p>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              ${totals.totalNeto.toLocaleString("es-CO")}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Neto a desembolsar (COP)</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6 text-emerald-600" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
              Total Devengados
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              ${totals.totalDevengado.toLocaleString("es-CO")}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Básicos + Turnos + Auxilio
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 text-blue-600" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
              Seguridad Social
            </p>
            <p className="text-2xl font-black text-red-600 mt-1">
              ${totals.totalDeducciones.toLocaleString("es-CO")}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Salud 4% + Pensión 4%
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-red-600" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
              Personal Liquidado
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {payrollRows.length}{" "}
              <span className="text-xs font-semibold text-slate-400">empleados</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {Math.round(totals.totalHoras * 100) / 100} hrs suplementarias
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6 text-purple-600" />
          </div>
        </div>
      </div>

      {/* Tabla General de Liquidación Quincenal de Toda la Empresa */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 uppercase tracking-wide">
              Planilla de Liquidación • Toda la Empresa ({quincenaLabel})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Incluye sueldo básico de la quincena, turnos/recargos, auxilio proporcional (&lt; 2 SMMLV), deducciones legales del 4% y neto a pagar.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Calculando nómina de todos los empleados...
          </div>
        ) : payrollRows.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No hay empleados en la base de datos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[11px] font-bold border-b border-slate-700">
                <tr>
                  <th className="py-3.5 px-4">Empleado / Cargo</th>
                  <th className="py-3.5 px-3">Cédula</th>
                  <th className="py-3.5 px-3 text-right">Básico Quincena</th>
                  <th className="py-3.5 px-3 text-right">Turnos / Extras</th>
                  <th className="py-3.5 px-3 text-right">Aux. Transporte</th>
                  <th className="py-3.5 px-3 text-right">Total Devengado</th>
                  <th className="py-3.5 px-3 text-right">Salud (4%)</th>
                  <th className="py-3.5 px-3 text-right">Pensión (4%)</th>
                  <th className="py-3.5 px-3 text-right">Total Deducido</th>
                  <th className="py-3.5 px-4 text-right">Neto Quincena</th>
                  <th className="py-3.5 px-3 text-center">Desprendible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {payrollRows.map((row) => (
                  <tr key={row.emp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{row.emp.name}</div>
                      <span
                        className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          row.emp.role === "COACH_PRO"
                            ? "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs"
                            : row.emp.role === "COACH"
                            ? "bg-purple-100 text-purple-800 border-purple-200"
                            : "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {row.emp.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                      {row.emp.documentNumber}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700">
                      ${row.basicQuincenal.toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      <div className="font-bold text-blue-600">
                        ${row.pagoTurnos.toLocaleString("es-CO")}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {row.turnosCount} turnos ({row.horasTurnos}h)
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      <div
                        className={
                          row.auxTransporte > 0
                            ? "font-bold text-emerald-600"
                            : "text-slate-400"
                        }
                      >
                        ${row.auxTransporte.toLocaleString("es-CO")}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {row.auxTransporte > 0
                          ? `${row.daysForTransport}d quincena`
                          : "Excluido > 2 SMMLV"}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                      ${row.totalDevengado.toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-red-600">
                      -${row.deduccionSalud.toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-red-600">
                      -${row.deduccionPension.toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-red-700 bg-red-50/30">
                      -${row.totalDeducciones.toLocaleString("es-CO")}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-sm text-emerald-700 bg-emerald-50/40">
                      ${row.netoPagar.toLocaleString("es-CO")} COP
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => setPaySlipTarget(row.emp)}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
                <tr>
                  <td colSpan={2} className="py-3.5 px-4 text-slate-900 uppercase text-[11px]">
                    TOTALES EMPRESA ({payrollRows.length} EMPLEADOS):
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono">
                    ${payrollRows.reduce((a, b) => a + b.basicQuincenal, 0).toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-blue-700">
                    ${totals.totalTurnosPago.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-emerald-700">
                    ${totals.totalTransporte.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-slate-900 font-black">
                    ${totals.totalDevengado.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-red-700">
                    -${totals.totalSalud.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-red-700">
                    -${totals.totalPension.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-red-800 font-black">
                    -${totals.totalDeducciones.toLocaleString("es-CO")}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-emerald-800 font-black text-sm">
                    ${totals.totalNeto.toLocaleString("es-CO")} COP
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Desprendible Individual */}
      {paySlipTarget && (
        <PaySlipModal
          isOpen={Boolean(paySlipTarget)}
          onClose={() => setPaySlipTarget(null)}
          employee={paySlipTarget}
          workLogs={workLogs.filter((l) => l.employeeId === paySlipTarget.id)}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
        />
      )}
    </div>
  );
}
