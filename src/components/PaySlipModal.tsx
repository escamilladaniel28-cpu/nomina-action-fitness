"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  FileText,
  DollarSign,
  Calendar,
  Download,
  AlertCircle,
  Percent,
  Bus,
  Clock,
  Sparkles,
  Info,
  HeartPulse,
} from "lucide-react";
import { generateActionFitnessPaySlipPDF, PaySlipData } from "@/lib/payslip-pdf";
import { splitDayAndNightMinutes } from "@/lib/calculations";
import {
  LIMITE_AUXILIO_TRANSPORTE,
  AUXILIO_TRANSPORTE_MENSUAL,
  AUXILIO_TRANSPORTE_QUINCENAL,
} from "@/lib/constants";

interface PaySlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    role: string;
    baseSalary: number;
    location?: {
      name: string;
      costCenterCode: string;
    } | null;
  };
  workLogs: Array<{
    id: string;
    date: string | Date;
    shiftType: string;
    startTime1?: string;
    endTime1?: string;
    startTime2?: string | null;
    endTime2?: string | null;
    hoursWorked: number;
    totalPayment: number;
    isHoliday: boolean;
    location?: {
      name: string;
      costCenterCode: string;
    } | null;
  }>;
  selectedMonth: number;
  selectedYear: number;
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

export default function PaySlipModal({
  isOpen,
  onClose,
  employee,
  workLogs,
  selectedMonth,
  selectedYear,
}: PaySlipModalProps) {
  const [periodType, setPeriodType] = useState<"QUINCENA_1" | "QUINCENA_2" | "MES_COMPLETO">(
    "QUINCENA_1"
  );

  // Básico del período editable
  const defaultBasic =
    periodType === "MES_COMPLETO"
      ? employee.baseSalary
      : Math.round(employee.baseSalary / 2);
  const [basicSalaryInput, setBasicSalaryInput] = useState<string>(String(defaultBasic));

  // Valor hora ordinaria legal (divisor 210 hrs para 2026)
  const hourlyRate = employee.baseSalary / 210;

  // Filtrado de turnos según el período seleccionado
  const filteredLogs = useMemo(() => {
    return workLogs.filter((log) => {
      const logDate = new Date(log.date);
      const day = logDate.getUTCDate();

      if (periodType === "QUINCENA_1") {
        return day >= 1 && day <= 15;
      } else if (periodType === "QUINCENA_2") {
        return day >= 16 && day <= 31;
      }
      return true; // MES_COMPLETO
    });
  }, [workLogs, periodType]);

  // Desglose de horas diurnas y nocturnas del período
  const shiftMetrics = useMemo(() => {
    let totalDayMin = 0;
    let totalNightMin = 0;
    let totalOtMin = 0;

    filteredLogs.forEach((log) => {
      if (log.startTime1 && log.endTime1) {
        const b1 = splitDayAndNightMinutes(log.startTime1, log.endTime1);
        const b2 =
          log.startTime2 && log.endTime2
            ? splitDayAndNightMinutes(log.startTime2, log.endTime2)
            : { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };

        const dayMin = b1.dayMinutes + b2.dayMinutes;
        const nightMin = b1.nightMinutes + b2.nightMinutes;
        const totMin = dayMin + nightMin;

        totalDayMin += dayMin;
        totalNightMin += nightMin;
        if (totMin > 480) {
          totalOtMin += totMin - 480;
        }
      }
    });

    const dayHours = Math.round((totalDayMin / 60) * 100) / 100;
    const nightHours = Math.round((totalNightMin / 60) * 100) / 100;
    const otHours = Math.round((totalOtMin / 60) * 100) / 100;

    // Recargo nocturno ordinario: 35% del valor hora
    const nightSurcharge = Math.round((totalNightMin / 60) * hourlyRate * 0.35);
    const otPay = Math.round((totalOtMin / 60) * hourlyRate * 1.25);
    const totalSupplementary = nightSurcharge + otPay;

    const formattedDayDuration = `${Math.floor(totalDayMin / 60)}h ${totalDayMin % 60}m`;
    const formattedNightDuration = `${Math.floor(totalNightMin / 60)}h ${totalNightMin % 60}m`;

    return {
      totalDayMin,
      totalNightMin,
      dayHours,
      nightHours,
      otHours,
      formattedDayDuration,
      formattedNightDuration,
      nightSurcharge,
      otPay,
      totalSupplementary,
    };
  }, [filteredLogs, hourlyRate]);

  // Turnos / Horas del período
  const supplementaryHours = filteredLogs.reduce((acc, l) => acc + l.hoursWorked, 0);
  const rawWorkLogsPay = filteredLogs.reduce((acc, l) => acc + l.totalPayment, 0);

  // Para empleados con básico fijo (>0), lo suplementario a devengar son los recargos nocturnos y horas extras ($108.945 para Milton)
  const autoSupplementaryPay =
    employee.baseSalary > 0 && shiftMetrics.totalNightMin > 0
      ? shiftMetrics.totalSupplementary
      : rawWorkLogsPay;

  const [supplementaryPayInput, setSupplementaryPayInput] = useState<string>(
    String(autoSupplementaryPay)
  );

  // =========================================================================
  // REGLA LEGAL 2026: AUXILIO DE TRANSPORTE PRORRATEADO POR DÍAS EFECTIVOS
  // Tarifa diaria: $8,303.17 ($249.095 mensual / 30 días base CST).
  // Por defecto: 15 días en quincena ($124.548) o 30 días en mes ($249.095).
  // La Gerente puede ajustar los días en caso de faltas, licencias o incapacidades.
  // =========================================================================
  const VALOR_DIA_TRANSPORTE = 8303.17;
  const isEntitledToTransport = employee.baseSalary <= LIMITE_AUXILIO_TRANSPORTE;

  const defaultTransportDays = periodType === "MES_COMPLETO" ? "30" : "15";
  const [transportDaysInput, setTransportDaysInput] = useState<string>(defaultTransportDays);

  // Sincronizar días cuando cambia el período seleccionado
  useEffect(() => {
    setTransportDaysInput(periodType === "MES_COMPLETO" ? "30" : "15");
  }, [periodType]);

  const transportDays = Math.max(0, parseInt(transportDaysInput, 10) || 0);
  const transportAllowance = isEntitledToTransport
    ? Math.round(transportDays * VALOR_DIA_TRANSPORTE)
    : 0;

  // Inputs manuales gerenciales
  const [auxilioMonta, setAuxilioMonta] = useState<string>("0");
  const [completarTurnoHours, setCompletarTurnoHours] = useState<string>("0");
  const [completarTurnoValue, setCompletarTurnoValue] = useState<string>("0");
  const [disabilityPay, setDisabilityPay] = useState<string>("0");
  const [otherDeductions, setOtherDeductions] = useState<string>("0");

  const monthName = MONTH_NAMES[selectedMonth - 1] || "Mes";

  // Sincronizar básico cuando cambia el período
  useEffect(() => {
    const calculatedBasic =
      periodType === "MES_COMPLETO"
        ? employee.baseSalary
        : Math.round(employee.baseSalary / 2);
    setBasicSalaryInput(String(calculatedBasic));
  }, [periodType, employee.baseSalary]);

  // Sincronizar pago de turnos cuando cambian los logs
  useEffect(() => {
    setSupplementaryPayInput(String(autoSupplementaryPay));
  }, [autoSupplementaryPay]);

  if (!isOpen) return null;

  // Valores numéricos parseados y redondeados a enteros para consistencia contable exacta
  const basicNum = Math.round(parseFloat(basicSalaryInput) || 0);
  const supplementaryNum = Math.round(parseFloat(supplementaryPayInput) || 0);
  const transportNum = Math.round(transportAllowance || 0);
  const auxilioMontaNum = Math.round(parseFloat(auxilioMonta) || 0);
  const completarTurnoNum = Math.round(parseFloat(completarTurnoValue) || 0);
  const disabilityNum = Math.round(parseFloat(disabilityPay) || 0);
  const otherDeductionsNum = Math.round(parseFloat(otherDeductions) || 0);

  // Total Devengado: Suma de los valores enteros de cada concepto
  const totalEarnings =
    basicNum +
    supplementaryNum +
    transportNum +
    auxilioMontaNum +
    completarTurnoNum +
    disabilityNum;

  // =========================================================================
  // BASE DE CÁLCULO DE DEDUCCIONES (IBC):
  // Estrictamente: Básico + Recargos Nocturnos + Extras + Incapacidades.
  // El Auxilio de Transporte, el Auxilio de Monta y Completar Turno quedan excluidos del IBC.
  // =========================================================================
  const ibcBase = Math.max(0, basicNum + supplementaryNum + disabilityNum);

  // Deducciones legales de ley: 4% EPS y 4% AFP sobre el IBC
  const healthContribution = Math.round(ibcBase * 0.04);
  const pensionContribution = Math.round(ibcBase * 0.04);
  const totalLegalDeductions = healthContribution + pensionContribution;

  const totalDeductions = totalLegalDeductions + otherDeductionsNum;

  // Neto a pagar exacto (Total Devengado - Total Deducciones)
  const netPay = Math.max(0, totalEarnings - totalDeductions);

  // Fechas formales para el documento
  const today = new Date();
  const printDateStr = today.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const settlementDateStr =
    periodType === "QUINCENA_1"
      ? `15/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`
      : `30/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`;

  const periodLabel =
    periodType === "QUINCENA_1"
      ? `Quincena 1 (01 al 15 de ${monthName} ${selectedYear})`
      : periodType === "QUINCENA_2"
      ? `Quincena 2 (16 al 30 de ${monthName} ${selectedYear})`
      : `Mes Completo (01 al 30 de ${monthName} ${selectedYear})`;

  const handleDownloadPDF = () => {
    // Sede y Centro de Costos para el comprobante
    const shiftWithLoc = filteredLogs.find((l) => l.location);
    const loc = shiftWithLoc?.location || employee.location || { name: "CC Viva", costCenterCode: "046" };

    const paySlipPayload: PaySlipData = {
      location: loc,
      employee: {
        id: employee.id,
        name: employee.name,
        documentNumber: employee.documentNumber,
        role: employee.role,
        baseSalary: employee.baseSalary,
        hourlyRate,
      },
      period: {
        type: periodType,
        label: periodLabel,
        startDateStr: periodType === "QUINCENA_2" ? "16" : "01",
        endDateStr: periodType === "QUINCENA_1" ? "15" : "30",
        settlementDate: settlementDateStr,
        printDate: printDateStr,
      },
      earnings: {
        basicSalary: basicNum,
        supplementaryPay: supplementaryNum,
        supplementaryHours: Math.round(supplementaryHours * 100) / 100,
        nightHoursFormatted:
          shiftMetrics.totalNightMin > 0 ? shiftMetrics.formattedNightDuration : undefined,
        dayHoursFormatted:
          shiftMetrics.totalDayMin > 0 ? shiftMetrics.formattedDayDuration : undefined,
        transportAllowance: transportNum,
        transportDays: transportDays,
        auxilioMonta: auxilioMontaNum,
        completarTurno: completarTurnoNum,
        completarTurnoHours: completarTurnoHours,
        disabilityPay: disabilityNum,
        totalEarnings,
      },
      deductions: {
        healthContribution,
        pensionContribution,
        otherDeductions: otherDeductionsNum,
        totalDeductions,
        ibcBase,
      },
      netPay,
    };

    generateActionFitnessPaySlipPDF(paySlipPayload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Cabecera del Modal Action Fitness */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  ACTION FITNESS • Desprendible de Nómina
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-slate-950">
                  LEGAL 2026
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {employee.name} (C.C. {employee.documentNumber}) — Cargo: {employee.role}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700">
          {/* Selector de Período y Datos Base */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Período a Liquidar *
              </label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="QUINCENA_1">Quincena 1 (01 al 15)</option>
                <option value="QUINCENA_2">Quincena 2 (16 al 30/31)</option>
                <option value="MES_COMPLETO">Mes Completo (01 al 30/31)</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">{periodLabel}</p>
            </div>

            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">BÁSICO MENSUAL</span>
              <span className="text-sm font-black text-slate-900">
                ${employee.baseSalary.toLocaleString("es-CO")} COP
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                Hora: ${Math.round(hourlyRate).toLocaleString("es-CO")} (divisor 210)
              </span>
            </div>

            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">TURNOS EN EL PERÍODO</span>
              <span className="text-sm font-black text-blue-600">
                {Math.round(supplementaryHours * 100) / 100} hrs ({filteredLogs.length} turnos)
              </span>
              <span className="text-[11px] text-indigo-600 font-semibold block mt-0.5">
                {shiftMetrics.totalNightMin > 0
                  ? `Recargo Nocturno: $${shiftMetrics.nightSurcharge.toLocaleString("es-CO")}`
                  : `WorkLog: $${autoSupplementaryPay.toLocaleString("es-CO")}`}
              </span>
            </div>
          </div>

          {/* Tabla Comparativa: Devengados vs Deducciones Lado a Lado */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* COLUMNA DEVENGADOS */}
            <div className="border border-emerald-200 rounded-xl overflow-hidden bg-white shadow-sm">
              <div className="bg-emerald-600 text-white px-4 py-2.5 flex items-center justify-between">
                <span className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4" />
                  Devengados
                </span>
                <span className="text-xs font-mono font-bold bg-emerald-700 px-2 py-0.5 rounded">
                  + Ingresos
                </span>
              </div>

              <div className="p-4 space-y-3.5 text-xs">
                {/* Básico Período (Editable) */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800">Sueldo Básico del Período</label>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Base IBC
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={basicSalaryInput}
                      onChange={(e) => setBasicSalaryInput(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Sugerido quincenal: ${defaultBasic.toLocaleString("es-CO")} COP
                  </p>
                </div>

                {/* Turnos / Horas Extras y Recargos Nocturnos */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="font-bold text-slate-800">
                        {shiftMetrics.totalNightMin > 0
                          ? `Recargo Nocturno Ordinario (${shiftMetrics.formattedNightDuration})`
                          : "Turnos / Recargos / Horas Extras"}
                      </label>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {Math.round(supplementaryHours * 100) / 100}h totales ({shiftMetrics.formattedDayDuration} diurnas + {shiftMetrics.formattedNightDuration} nocturnas)
                      </p>
                    </div>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Base IBC
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={supplementaryPayInput}
                      onChange={(e) => setSupplementaryPayInput(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* ======================================================= */}
                {/* AUXILIO DE TRANSPORTE PRORRATEADO POR DÍAS (2026)        */}
                {/* ======================================================= */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Bus className="w-3.5 h-3.5 text-blue-600" />
                      Auxilio de Transporte (Prorrateado)
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                      Excluido de IBC
                    </span>
                  </div>

                  {isEntitledToTransport ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-3 items-center">
                        <div>
                          <label className="text-[10px] font-bold text-slate-600 block mb-1">
                            Días de Transporte:
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="31"
                              step="1"
                              value={transportDaysInput}
                              onChange={(e) => setTransportDaysInput(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                              placeholder="15"
                            />
                            <span className="absolute right-2.5 top-1.5 text-[10px] text-slate-400 font-medium">
                              días
                            </span>
                          </div>
                        </div>

                        <div className="text-right bg-white p-2 border border-emerald-200 rounded-lg">
                          <span className="text-[10px] text-slate-500 block">
                            ${VALOR_DIA_TRANSPORTE.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/d x {transportDays}d
                          </span>
                          <span className="text-sm font-black font-mono text-emerald-700">
                            ${transportAllowance.toLocaleString("es-CO")} COP
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        Tarifa legal: $8,303.17/día ($249.095/30). En caso de faltas o incapacidades, ajuste los días a liquidar.
                      </p>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
                      <div className="flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[11px] font-bold text-amber-900">
                            El empleado no tiene derecho a auxilio de transporte por superar los 2 SMMLV.
                          </p>
                          <p className="text-[10px] text-amber-700 mt-0.5">
                            Salario base (${employee.baseSalary.toLocaleString("es-CO")}) &gt; Tope de 2 SMMLV (${LIMITE_AUXILIO_TRANSPORTE.toLocaleString("es-CO")}).
                          </p>
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-slate-500 text-xs">
                        $0 COP
                      </div>
                    </div>
                  )}
                </div>

                {/* Auxilio de Monta (Manual - Depende de Contrato) */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Auxilio de Monta (Manual)
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                      Excluido de IBC
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={auxilioMonta}
                      onChange={(e) => setAuxilioMonta(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Suma al total devengado, pero no genera deducciones ni afecta IBC.
                  </p>
                </div>

                {/* ======================================================= */}
                {/* COMPLETAR TURNO: HORAS Y VALOR EN COP (PERMITE $0)       */}
                {/* ======================================================= */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                      Completar Turno (Constancia y Ajuste)
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                      Excluido de IBC
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        Horas a constatar:
                      </span>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={completarTurnoHours}
                          onChange={(e) => setCompletarTurnoHours(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="15"
                        />
                        <span className="absolute right-2.5 top-1.5 text-[10px] text-slate-400 font-medium">
                          hrs
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        Valor adicional:
                      </span>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={completarTurnoValue}
                          onChange={(e) => setCompletarTurnoValue(e.target.value)}
                          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 leading-relaxed flex items-center gap-1">
                    <Info className="w-3 h-3 shrink-0 text-slate-400" />
                    <span>
                      Si el valor es <strong>$0</strong>, saldrá en el PDF como constancia (ej.{" "}
                      <em>&quot;{completarTurnoHours || 0} horas - $0&quot;</em>) sin alterar el pago neto.
                    </span>
                  </p>
                </div>

                {/* Incapacidades */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
                      Incapacidades (Manual)
                    </label>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Suma a Base IBC
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={disabilityPay}
                      onChange={(e) => setDisabilityPay(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    Suma a los Devengados y cotiza Seguridad Social (Salud 4% y Pensión 4%).
                  </p>
                </div>

                {/* Subtotal Devengado */}
                <div className="pt-2 border-t-2 border-emerald-100 flex items-center justify-between font-black text-emerald-800 text-sm">
                  <span>TOTAL DEVENGADO:</span>
                  <span>${totalEarnings.toLocaleString("es-CO")} COP</span>
                </div>
              </div>
            </div>

            {/* COLUMNA DEDUCCIONES */}
            <div className="border border-red-200 rounded-xl overflow-hidden bg-white shadow-sm flex flex-col">
              <div className="bg-red-600 text-white px-4 py-2.5 flex items-center justify-between">
                <span className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Percent className="w-4 h-4" />
                  Deducciones
                </span>
                <span className="text-xs font-mono font-bold bg-red-700 px-2 py-0.5 rounded">
                  - Ley Colombiana
                </span>
              </div>

              <div className="p-4 space-y-3.5 text-xs flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  {/* Banner de Base IBC */}
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 space-y-1">
                    <div className="flex items-center justify-between font-bold text-xs">
                      <span>BASE COTIZACIÓN (IBC):</span>
                      <span className="font-mono text-sm text-amber-950 font-black">
                        ${ibcBase.toLocaleString("es-CO")} COP
                      </span>
                    </div>
                    <p className="text-[10px] text-amber-800 leading-relaxed">
                      Fórmula legal: Básico (${basicNum.toLocaleString("es-CO")}) + Recargos/Extras (${supplementaryNum.toLocaleString("es-CO")})
                      {disabilityNum > 0 ? ` + Incapacidades ($${disabilityNum.toLocaleString("es-CO")})` : ""}. Excluye Transporte, Monta y Completar Turno.
                    </p>
                  </div>

                  {/* Salud EPS 4% */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <p className="font-semibold text-slate-800">Aporte Salud (EPS)</p>
                      <p className="text-[11px] text-slate-400">4.0% sobre base IBC</p>
                    </div>
                    <span className="font-bold text-red-600 text-sm font-mono">
                      ${healthContribution.toLocaleString("es-CO")}
                    </span>
                  </div>

                  {/* Pensión AFP 4% */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <p className="font-semibold text-slate-800">Aporte Pensión (AFP)</p>
                      <p className="text-[11px] text-slate-400">4.0% sobre base IBC</p>
                    </div>
                    <span className="font-bold text-red-600 text-sm font-mono">
                      ${pensionContribution.toLocaleString("es-CO")}
                    </span>
                  </div>

                  {/* Otras deducciones */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Otras Deducciones / Préstamos / Libranzas (Manual)
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={otherDeductions}
                        onChange={(e) => setOtherDeductions(e.target.value)}
                        className="w-full pl-6 pr-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>

                {/* Subtotal Deducciones */}
                <div className="pt-2 border-t-2 border-red-100 flex items-center justify-between font-black text-red-800 text-sm mt-4">
                  <span>TOTAL DEDUCCIONES:</span>
                  <span className="font-mono text-base">
                    ${totalDeductions.toLocaleString("es-CO")} COP
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Tarjeta de Resumen Neto Final */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg border-2 border-amber-500">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                  Resumen de Pago Neto
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">
                  {periodLabel}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Fecha Liquidación: <strong className="text-white">{settlementDateStr}</strong> •
                Fecha Impresión: <strong className="text-white">{printDateStr}</strong>
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 uppercase font-semibold block">
                Total Neto a Transferir
              </span>
              <span className="text-2xl sm:text-3xl font-black text-amber-400 tracking-tight">
                ${netPay.toLocaleString("es-CO")} <span className="text-xs text-slate-300">COP</span>
              </span>
            </div>
          </div>
        </div>

        {/* Footer con Acciones */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cerrar
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-xl text-xs font-bold shadow-md shadow-red-600/30 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Descargar Desprendible PDF (Action Fitness)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
