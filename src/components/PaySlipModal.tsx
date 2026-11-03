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
  Car,
  CalendarCheck,
} from "lucide-react";
import { generateActionFitnessPaySlipPDF, PaySlipData } from "@/lib/payslip-pdf";
import { useToast } from "@/components/ToastProvider";
import {
  splitDayAndNightMinutes,
  calculateShiftWithTimes,
  calculateNightSurcharge,
} from "@/lib/calculations";
import {
  SMMLV_2026,
  LIMITE_AUXILIO_TRANSPORTE,
  AUXILIO_TRANSPORTE_MENSUAL,
  AUXILIO_TRANSPORTE_QUINCENAL,
  isColombianHolidayOrSunday,
} from "@/lib/constants";

function parseMoneyInput(val: string | number): number {
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  const cleanStr = String(val).trim().replace(/\$/g, "").replace(/\s/g, "");
  if (!cleanStr) return 0;
  const normalized = /^\d{1,3}(\.\d{3})+$/.test(cleanStr)
    ? cleanStr.replace(/\./g, "")
    : cleanStr.replace(/,/g, ".");
  const num = parseFloat(normalized);
  return isNaN(num) ? 0 : num;
}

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
  const toast = useToast();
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

  // Helper para identificar si un turno cae en domingo o festivo oficial
  const isDominicalOrHoliday = (log: (typeof workLogs)[0]) => {
    if (log.isHoliday) return true;
    const check = isColombianHolidayOrSunday(log.date);
    return check.isHoliday || check.isSunday;
  };

  // 1. CÁLCULO AUTOMÁTICO DE DOMINICALES Y FESTIVOS (Tarifa legal 1.90x)
  const holidayMetrics = useMemo(() => {
    let holidayMin = 0;
    let holidayPay = 0;

    filteredLogs.forEach((log) => {
      if (isDominicalOrHoliday(log) && log.startTime1 && log.endTime1 && log.shiftType !== "DESCANSO") {
        const calc = calculateShiftWithTimes(
          employee.baseSalary,
          log.startTime1,
          log.endTime1,
          log.startTime2,
          log.endTime2,
          true // Forzar recargo dominical/festivo 1.90x
        );
        holidayMin += calc.totalMinutes;
        holidayPay += calc.totalPayment;
      }
    });

    const holidayHours = Math.round((holidayMin / 60) * 100) / 100;
    return {
      holidayMin,
      holidayHours,
      holidayPay: Math.round(holidayPay),
    };
  }, [filteredLogs, employee.baseSalary]);

  // 2. Desglose de horas diurnas y nocturnas ordinarias (Días hábiles de lunes a sábado)
  const shiftMetrics = useMemo(() => {
    let totalDayMin = 0;
    let totalNightMin = 0;
    let totalOtMin = 0;

    filteredLogs.forEach((log) => {
      // Excluimos dominicales y festivos porque se liquidan aparte en DOMINICAL/FESTI
      if (!isDominicalOrHoliday(log) && log.startTime1 && log.endTime1 && log.shiftType !== "DESCANSO") {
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
    // Cálculo con punto flotante exacto sin redondeos intermedios: (horas * (baseSalary / 210) * 0.35)
    const exactHourlyRate = employee.baseSalary / 210;
    const nightSurcharge = Math.round((totalNightMin / 60) * exactHourlyRate * 0.35);
    const otPay = Math.round((totalOtMin / 60) * exactHourlyRate * 1.25);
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
  }, [filteredLogs, employee.baseSalary]);

  // Turnos / Horas totales del período
  const supplementaryHours = filteredLogs.reduce((acc, l) => acc + l.hoursWorked, 0);

  // Para empleados con básico fijo (>0), lo suplementario ordinario son recargos nocturnos y horas extras
  const autoSupplementaryPay =
    employee.baseSalary > 0
      ? shiftMetrics.totalSupplementary
      : filteredLogs
          .filter((l) => !isDominicalOrHoliday(l))
          .reduce((acc, l) => acc + l.totalPayment, 0);

  // Estado editable para Horas Nocturnas y Valor Liquidado (35%)
  const [nightHoursInput, setNightHoursInput] = useState<string>(
    String(shiftMetrics.nightHours || 0)
  );
  const [supplementaryPayInput, setSupplementaryPayInput] = useState<string>(
    String(autoSupplementaryPay)
  );
  const [isManualSurchargeOverride, setIsManualSurchargeOverride] = useState<boolean>(false);

  // Concepto DOMINICAL/FESTI (1.90x)
  const [holidayPayInput, setHolidayPayInput] = useState<string>(String(holidayMetrics.holidayPay));
  const [holidayHoursInput, setHolidayHoursInput] = useState<string>(String(holidayMetrics.holidayHours));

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

  // =========================================================================
  // REGLA 2026: AUXILIO DE MOVILIDAD (No salarial / Excluido de IBC)
  // Por defecto: $119,278 para quincenas o $238,556 para mes completo.
  // =========================================================================
  const defaultMobility = periodType === "MES_COMPLETO" ? "238556" : "119278";
  const [mobilityAllowanceInput, setMobilityAllowanceInput] = useState<string>(defaultMobility);

  // Sincronizar movilidad cuando cambia el período
  useEffect(() => {
    setMobilityAllowanceInput(periodType === "MES_COMPLETO" ? "238556" : "119278");
  }, [periodType]);

  // Inputs manuales gerenciales
  const [auxilioMonta, setAuxilioMonta] = useState<string>("0");
  const [completarTurnoHours, setCompletarTurnoHours] = useState<string>("15");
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
    const hours = shiftMetrics.nightHours || 0;
    setNightHoursInput(String(hours));
    const autoPay =
      employee.baseSalary > 0
        ? calculateNightSurcharge(employee.baseSalary, hours)
        : autoSupplementaryPay;
    setSupplementaryPayInput(String(autoPay));
  }, [autoSupplementaryPay, shiftMetrics.nightHours, employee.baseSalary]);

  // Sincronizar dominicales/festivos cuando cambian los logs
  useEffect(() => {
    setHolidayPayInput(String(holidayMetrics.holidayPay));
    setHolidayHoursInput(String(holidayMetrics.holidayHours));
  }, [holidayMetrics.holidayPay, holidayMetrics.holidayHours]);

  if (!isOpen) return null;

  // Valores numéricos parseados y redondeados a enteros para consistencia contable exacta
  const basicNum = Math.round(parseMoneyInput(basicSalaryInput));
  const nightHoursNum = Math.round((parseFloat(String(nightHoursInput).replace(/,/g, ".")) || 0) * 100) / 100;

  // Cálculo exacto del recargo nocturno:
  // Cuando el usuario ingresa 26 horas, calculateNightSurcharge(employee.baseSalary, 26) arroja estrictamente $75.873
  const nightSurchargeNum = isManualSurchargeOverride
    ? Math.round(parseMoneyInput(supplementaryPayInput))
    : employee.baseSalary > 0
    ? calculateNightSurcharge(employee.baseSalary, nightHoursNum)
    : Math.round(parseMoneyInput(supplementaryPayInput));

  const holidayPayNum = Math.round(parseMoneyInput(holidayPayInput));
  const holidayHoursNum = Math.round((parseFloat(String(holidayHoursInput).replace(/,/g, ".")) || 0) * 100) / 100;
  const transportNum = Math.round(transportAllowance || 0);
  const mobilityNum = Math.round(parseMoneyInput(mobilityAllowanceInput));
  const auxilioMontaNum = Math.round(parseMoneyInput(auxilioMonta));
  const completarTurnoNum = Math.round(parseMoneyInput(completarTurnoValue));
  const disabilityNum = Math.round(parseMoneyInput(disabilityPay));
  const otherDeductionsNum = Math.round(parseMoneyInput(otherDeductions));

  // Total Devengado: Suma de todos los conceptos de ingresos
  const totalEarnings =
    basicNum +
    nightSurchargeNum +
    holidayPayNum +
    transportNum +
    mobilityNum +
    auxilioMontaNum +
    completarTurnoNum +
    disabilityNum;

  // =========================================================================
  // BASE DE CÁLCULO DE DEDUCCIONES (IBC) DEFINITIVA:
  // Estrictamente: Básico + Recargos Nocturnos + Horas Extras + Dominicales/Festivos + Incapacidades.
  // El Auxilio de Transporte y el Auxilio de Movilidad quedan TOTALMENTE EXCLUIDOS (igual que Monta y Completar Turno).
  //
  // REGLA LEGAL DE SEGURIDAD SOCIAL (CST / Ley 100 Art. 18 / Decreto 780 de 2016):
  // En ningún caso la base IBC podrá ser inferior al SMMLV mensual ($1.750.905 COP)
  // o su proporción por días trabajados en quincena ($875.453 COP para 15 días).
  // =========================================================================
  const calculatedIbc = basicNum + nightSurchargeNum + holidayPayNum + disabilityNum;
  const periodDays = periodType === "MES_COMPLETO" ? 30 : 15;
  const effectiveDaysForIbc = Math.min(transportDays, periodDays);
  const minLegalIbc =
    employee.baseSalary >= SMMLV_2026 && effectiveDaysForIbc > 0
      ? Math.round((SMMLV_2026 / 30) * effectiveDaysForIbc)
      : 0;

  const ibcBase = Math.max(calculatedIbc, minLegalIbc);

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
        supplementaryPay: nightSurchargeNum,
        supplementaryHours: nightHoursNum,
        nightHours: nightHoursNum,
        nightHoursFormatted: `${nightHoursNum} hrs`,
        nightSurchargePay: nightSurchargeNum,
        dayHoursFormatted:
          shiftMetrics.totalDayMin > 0 ? shiftMetrics.formattedDayDuration : undefined,
        holidayPay: holidayPayNum,
        holidayHours: holidayHoursNum,
        transportAllowance: transportNum,
        transportDays: transportDays,
        mobilityAllowance: mobilityNum,
        auxilioMonta: auxilioMontaNum,
        completarTurno: completarTurnoNum,
        completarTurnoHours: completarTurnoHours || "15.00",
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

    toast.success("Descargando desprendible...");
    generateActionFitnessPaySlipPDF(paySlipPayload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Cabecera del Modal Action Fitness */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500/80 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white tracking-wide truncate">
                  Desprendible de Nómina
                </h2>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-slate-950 shrink-0">
                  LEGAL 2026
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {employee.name} (C.C. {employee.documentNumber})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div className="p-3.5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6 flex-1 text-slate-700">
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
                      Base de Salud y Pensión
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={basicSalaryInput}
                      onChange={(e) => setBasicSalaryInput(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Sugerido quincenal: ${defaultBasic.toLocaleString("es-CO")} COP
                  </p>
                </div>

                {/* Recargo Nocturno Ordinario (35%) */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        Recargo Nocturno Ordinario (35%)
                      </label>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {nightHoursNum > 0
                          ? `${nightHoursNum} hrs nocturnas liquidadas`
                          : "Ingresa el número de horas de recargo nocturno"}
                      </p>
                    </div>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Base de Salud y Pensión
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Input exclusivo para las Horas de Recargo Nocturno */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Horas de Recargo Nocturno:
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={nightHoursInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNightHoursInput(val);
                            const clean = val.replace(/,/g, ".");
                            const hrs = parseFloat(clean);
                            if (!isNaN(hrs) && hrs >= 0) {
                              const calculated = calculateNightSurcharge(employee.baseSalary, hrs);
                              setSupplementaryPayInput(String(calculated));
                            } else {
                              setSupplementaryPayInput("0");
                            }
                          }}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Ej. 26"
                        />
                        <span className="absolute right-3 top-2 text-[11px] font-bold text-slate-400">
                          hrs
                        </span>
                      </div>
                    </div>

                    {/* Monto calculado automáticamente */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-700">
                          Monto Calculado (COP):
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsManualSurchargeOverride(!isManualSurchargeOverride)}
                          className="text-[10px] text-blue-600 hover:text-blue-800 underline font-medium cursor-pointer"
                        >
                          {isManualSurchargeOverride ? "Usar cálculo auto" : "Ajuste manual"}
                        </button>
                      </div>

                      {isManualSurchargeOverride ? (
                        <div className="relative">
                          <span className="absolute left-2.5 top-2 text-slate-400 font-bold">$</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={supplementaryPayInput}
                            onChange={(e) => setSupplementaryPayInput(e.target.value)}
                            className="w-full pl-6 pr-3 py-2 bg-white border border-amber-300 rounded-lg text-xs font-black text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="0"
                          />
                        </div>
                      ) : (
                        <div className="w-full px-3 py-2 bg-blue-50/70 border border-blue-200 rounded-lg text-xs font-black text-blue-900 flex items-center justify-between">
                          <span>${nightSurchargeNum.toLocaleString("es-CO")} COP</span>
                          <span className="text-[10px] font-bold text-blue-600 bg-white px-2 py-0.5 rounded border border-blue-200">
                            35% CST
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500">
                    Fórmula legal: {nightHoursNum} hrs x (${(employee.baseSalary / 210).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/hr) x 35% = <strong className="text-slate-900">${nightSurchargeNum.toLocaleString("es-CO")} COP</strong> (Suma a Total Devengado y Base de Salud y Pensión)
                  </p>
                </div>

                {/* DOMINICAL / FESTI (1.90x) */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="font-bold text-slate-800 flex items-center gap-1.5">
                        <CalendarCheck className="w-3.5 h-3.5 text-amber-600" />
                        DOMINICAL / FESTI (1.90x)
                      </label>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {holidayMetrics.holidayHours} hrs registradas en domingos o festivos
                      </p>
                    </div>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Base de Salud y Pensión
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        Horas dominicales (1.90x):
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={holidayHoursInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHolidayHoursInput(val);
                          const clean = val.replace(/,/g, ".");
                          const hrs = parseFloat(clean);
                          if (!isNaN(hrs) && hrs >= 0) {
                            // Cálculo estricto de punto flotante exacto: (horas * (baseSalary / 210) * 1.90)
                            const exact = hrs * (employee.baseSalary / 210) * 1.90;
                            setHolidayPayInput(String(Math.round(exact)));
                          }
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        Valor liquidado:
                      </span>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={holidayPayInput}
                          onChange={(e) => setHolidayPayInput(e.target.value)}
                          className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-amber-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Fórmula exacta: {holidayHoursInput || 0}h x (${(employee.baseSalary / 210).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/h) x 1.90x = ${Math.round((parseFloat(holidayHoursInput) || 0) * (employee.baseSalary / 210) * 1.90).toLocaleString("es-CO")} COP
                  </p>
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
                      Excluido de Salud y Pensión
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

                {/* AUXILIO DE MOVILIDAD */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-blue-600" />
                      Auxilio de Movilidad
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                      Excluido de Salud y Pensión
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={mobilityAllowanceInput}
                      onChange={(e) => setMobilityAllowanceInput(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder={periodType === "MES_COMPLETO" ? "238556" : "119278"}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Sugerido: ${periodType === "MES_COMPLETO" ? "238,556 (Mes)" : "119,278 (Quincena)"} COP. No salarial ni prestacional.
                  </p>
                </div>

                {/* Auxilio de Monta (Manual - Depende de Contrato) */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Auxilio de Monta (Manual)
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                      Excluido de Salud y Pensión
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={auxilioMonta}
                      onChange={(e) => setAuxilioMonta(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Suma al total devengado, pero no genera deducciones ni afecta la Base de Salud y Pensión.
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
                      Excluido de Salud y Pensión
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
                          step="any"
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
                      Por defecto se imprime como <strong>COMPLETAR TURNO 15.00 $0.00</strong> en el comprobante cuando no se ingrese un valor.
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
                      Suma a Base de Salud y Pensión
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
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
                      <span>BASE DE SALUD Y PENSIÓN:</span>
                      <span className="font-mono text-sm text-amber-950 font-black">
                        ${ibcBase.toLocaleString("es-CO")} COP
                      </span>
                    </div>
                    <p className="text-[10px] text-amber-800 leading-relaxed">
                      Fórmula legal: Básico (${basicNum.toLocaleString("es-CO")}) + Recargo Nocturno (${nightSurchargeNum.toLocaleString("es-CO")})
                      {holidayPayNum > 0 ? ` + Dominical/Festi ($${holidayPayNum.toLocaleString("es-CO")})` : ""}
                      {disabilityNum > 0 ? ` + Incapacidades ($${disabilityNum.toLocaleString("es-CO")})` : ""}.
                      Transporte y Movilidad quedan totalmente excluidos.
                    </p>
                  </div>

                  {/* Salud EPS 4% */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <p className="font-semibold text-slate-800">Aporte Salud (EPS)</p>
                      <p className="text-[11px] text-slate-400">4.0% sobre Base de Salud y Pensión</p>
                    </div>
                    <span className="font-bold text-red-600 text-sm font-mono">
                      ${healthContribution.toLocaleString("es-CO")}
                    </span>
                  </div>

                  {/* Pensión AFP 4% */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <p className="font-semibold text-slate-800">Aporte Pensión (AFP)</p>
                      <p className="text-[11px] text-slate-400">4.0% sobre Base de Salud y Pensión</p>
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
                        step="any"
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
          <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-lg border-2 border-amber-500">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                  Resumen de Pago Neto
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">
                  {periodLabel}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-1">
                Fecha Liquidación: <strong className="text-white">{settlementDateStr}</strong>
              </p>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-400 uppercase font-semibold block">
                Total Neto a Transferir
              </span>
              <span className="text-xl sm:text-3xl font-black text-amber-400 tracking-tight">
                ${netPay.toLocaleString("es-CO")} <span className="text-xs text-slate-300">COP</span>
              </span>
            </div>
          </div>
        </div>

        {/* Footer con Acciones */}
        <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs border border-slate-300 transition-colors cursor-pointer text-center"
          >
            Cerrar
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black rounded-xl text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer text-center"
          >
            <Download className="w-4 h-4 text-slate-950 shrink-0" />
            <span>Descargar Desprendible PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
