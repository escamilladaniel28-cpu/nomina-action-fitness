import * as XLSX from "xlsx";
import { Employee, WorkLog } from "@/types/payroll";
import { calculateTransportAllowance, calculateShiftWithTimes, splitDayAndNightMinutes } from "./calculations";

export interface PeriodInfo {
  year: number;
  month: number;
  periodType: "QUINCENA_1" | "QUINCENA_2";
  label: string;
}

export function generateCompanyPayrollMultiSheetExcel(
  employees: Employee[],
  workLogs: WorkLog[],
  periodInfo: PeriodInfo
): Uint8Array {
  const workbook = XLSX.utils.book_new();

  // ==========================================
  // PESTAÑA 1: RESUMEN GENERAL DE NÓMINA
  // ==========================================
  const summaryTitle = [
    `ACTION FITNESS - SEDE VIVA BARRANQUILLA (NIT: 900.852.147-3)`,
  ];
  const summarySub = [
    `CONSOLIDADO GENERAL DE NÓMINA QUINCENAL • ${periodInfo.label.toUpperCase()}`,
  ];
  const summaryNote = [
    `Divisor Ley 2101 de 2021 (210 horas/mes) • Auxilio de Transporte (< 2 SMMLV) • IBC Salud/Pensión (4%)`,
  ];
  const blankRow: (string | number)[] = [];

  const summaryHeaders = [
    "No.",
    "Cédula",
    "Nombre del Empleado",
    "Cargo / Rol",
    "Salario Base Mes (COP)",
    "Básico Quincenal (COP)",
    "Turnos Registrados",
    "Horas Suplementarias",
    "Pago Turnos y Extras (COP)",
    "Días Laborados",
    "Auxilio Transporte Proporcional (COP)",
    "Total Devengado (COP)",
    "Salud EPS 4% (COP)",
    "Pensión AFP 4% (COP)",
    "Total Deducciones (COP)",
    "Neto a Pagar (COP)",
  ];

  const summaryRows: (string | number)[][] = [
    summaryTitle,
    summarySub,
    summaryNote,
    blankRow,
    summaryHeaders,
  ];

  let sumBasicoMes = 0;
  let sumBasicoQuincena = 0;
  let sumTurnosCount = 0;
  let sumHoras = 0;
  let sumPagoTurnos = 0;
  let sumAuxTransporte = 0;
  let sumTotalDevengado = 0;
  let sumSalud = 0;
  let sumPension = 0;
  let sumTotalDeducciones = 0;
  let sumNetoPagar = 0;

  // Mapa para los cálculos individuales de cada empleado
  const employeeCalculations = employees.map((emp, index) => {
    // Filtrar los logs de este empleado en este período
    const empLogs = workLogs.filter((l) => l.employeeId === emp.id);

    const basicQuincenal = Math.round(emp.baseSalary / 2);
    const turnosCount = empLogs.length;
    const horasSuplementarias =
      Math.round(empLogs.reduce((acc, l) => acc + l.hoursWorked, 0) * 100) / 100;
    const pagoTurnos = Math.round(
      empLogs.reduce((acc, l) => acc + l.totalPayment, 0)
    );

    // Días laborados únicos en la quincena
    const uniqueDaysWorked = new Set(
      empLogs.map((l) => {
        const d = new Date(l.date);
        return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
      })
    ).size;

    const daysForTransport = uniqueDaysWorked > 0 ? uniqueDaysWorked : 15;
    const transportCalc = calculateTransportAllowance(
      emp.baseSalary,
      daysForTransport
    );
    const auxTransporte = transportCalc.proportionalAllowance;

    const totalDevengado = basicQuincenal + pagoTurnos + auxTransporte;

    // Base IBC (en Colombia, el auxilio de transporte se excluye de aportes)
    const ibcBase = Math.max(0, totalDevengado - auxTransporte);
    const deduccionSalud = Math.round(ibcBase * 0.04);
    const deduccionPension = Math.round(ibcBase * 0.04);
    const totalDeducciones = deduccionSalud + deduccionPension;
    const netoPagar = totalDevengado - totalDeducciones;

    // Acumuladores de resumen
    sumBasicoMes += emp.baseSalary;
    sumBasicoQuincena += basicQuincenal;
    sumTurnosCount += turnosCount;
    sumHoras += horasSuplementarias;
    sumPagoTurnos += pagoTurnos;
    sumAuxTransporte += auxTransporte;
    sumTotalDevengado += totalDevengado;
    sumSalud += deduccionSalud;
    sumPension += deduccionPension;
    sumTotalDeducciones += totalDeducciones;
    sumNetoPagar += netoPagar;

    summaryRows.push([
      index + 1,
      emp.documentNumber || "N/A",
      emp.name,
      emp.role,
      emp.baseSalary,
      basicQuincenal,
      turnosCount,
      horasSuplementarias,
      pagoTurnos,
      daysForTransport,
      auxTransporte,
      totalDevengado,
      deduccionSalud,
      deduccionPension,
      totalDeducciones,
      netoPagar,
    ]);

    return {
      emp,
      empLogs,
      basicQuincenal,
      turnosCount,
      horasSuplementarias,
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

  // Fila de Totales de la Empresa
  summaryRows.push([
    "TOTALES",
    "-",
    `${employees.length} EMPLEADOS`,
    "-",
    sumBasicoMes,
    sumBasicoQuincena,
    sumTurnosCount,
    Math.round(sumHoras * 100) / 100,
    sumPagoTurnos,
    "-",
    sumAuxTransporte,
    sumTotalDevengado,
    sumSalud,
    sumPension,
    sumTotalDeducciones,
    sumNetoPagar,
  ]);

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);

  summarySheet["!cols"] = [
    { wch: 5 }, // No.
    { wch: 14 }, // Cédula
    { wch: 26 }, // Nombre
    { wch: 14 }, // Cargo
    { wch: 22 }, // Base Mes
    { wch: 22 }, // Básico Quincena
    { wch: 18 }, // Turnos
    { wch: 20 }, // Horas
    { wch: 24 }, // Pago Turnos
    { wch: 15 }, // Días
    { wch: 28 }, // Aux Transporte
    { wch: 24 }, // Devengado
    { wch: 18 }, // Salud
    { wch: 18 }, // Pensión
    { wch: 22 }, // Total Deducciones
    { wch: 22 }, // Neto a Pagar
  ];

  XLSX.utils.book_append_sheet(workbook, summarySheet, "Resumen General Nómina");

  // ==========================================
  // PESTAÑAS INDIVIDUALES POR CADA EMPLEADO
  // ==========================================
  const usedSheetNames = new Set<string>(["Resumen General Nómina"]);

  employeeCalculations.forEach((item) => {
    const { emp, empLogs } = item;

    // Nombre de pestaña (máximo 31 caracteres, sin caracteres especiales inválidos en Excel)
    let safeName = emp.name
      .replace(/[:\\/?*\[\]]/g, "")
      .trim()
      .slice(0, 26);
    if (!safeName) safeName = `Emp_${emp.documentNumber || emp.id.slice(0, 6)}`;

    let candidateName = safeName;
    let counter = 2;
    while (usedSheetNames.has(candidateName.toLowerCase())) {
      candidateName = `${safeName.slice(0, 23)}_${counter++}`;
    }
    usedSheetNames.add(candidateName.toLowerCase());

    const empRows: (string | number)[][] = [];

    // Encabezado del empleado
    empRows.push([`ACTION FITNESS • COMPROBANTE Y DETALLE DE TURNO INDIVIDUAL`]);
    empRows.push([
      `Empleado: ${emp.name} | C.C.: ${emp.documentNumber} | Cargo: ${emp.role}`,
    ]);
    empRows.push([
      `Salario Básico Mes: $${emp.baseSalary.toLocaleString("es-CO")} COP | Período: ${periodInfo.label}`,
    ]);
    empRows.push(blankRow);

    // Resumen Quincenal del Empleado
    empRows.push([
      "RESUMEN DE LIQUIDACIÓN QUINCENAL",
      "",
      "",
      "",
      "DEDUCCIONES LEGALES",
    ]);
    empRows.push([
      "Concepto Devengado",
      "Valor (COP)",
      "",
      "Concepto Deducción",
      "Valor (COP)",
    ]);
    empRows.push([
      "Sueldo Básico Quincenal (15 días):",
      item.basicQuincenal,
      "",
      "Aporte Salud EPS (4%):",
      item.deduccionSalud,
    ]);
    empRows.push([
      `Pago Turnos y Horas Extras (${item.horasSuplementarias}h):`,
      item.pagoTurnos,
      "",
      "Aporte Pensión AFP (4%):",
      item.deduccionPension,
    ]);
    empRows.push([
      `Auxilio de Transporte Proporcional (${item.daysForTransport} días):`,
      item.auxTransporte,
      "",
      "Total Deducciones:",
      item.totalDeducciones,
    ]);
    empRows.push([
      "TOTAL DEVENGADO:",
      item.totalDevengado,
      "",
      "NETO A PAGAR EN QUINCENA:",
      item.netoPagar,
    ]);
    empRows.push(blankRow);

    // Detalle de Turnos
    empRows.push([`DETALLE DIARIO DE TURNOS REGISTRADOS EN LA QUINCENA`]);
    empRows.push([
      "Fecha",
      "Turno",
      "Entrada 1",
      "Salida 1",
      "Entrada 2 (Partido)",
      "Salida 2 (Partido)",
      "Horas Trabajadas",
      "HED (Extras Diurnas)",
      "HEN (Extras Nocturnas)",
      "RN (Recargo Nocturno)",
      "¿Festivo/Dominical?",
      "Estado Quincena",
      "Autorizado Por",
      "Total Pago Turno (COP)",
    ]);

    let empTotalHoras = 0;
    let empTotalHED = 0;
    let empTotalHEN = 0;
    let empTotalRN = 0;
    let empTotalPago = 0;

    if (empLogs.length === 0) {
      empRows.push([
        "Sin registros",
        "-",
        "-",
        "-",
        "-",
        "-",
        0,
        0,
        0,
        0,
        "-",
        "Abierto",
        "-",
        0,
      ]);
    } else {
      empLogs.forEach((log) => {
        const isPartido = log.shiftType === "PARTIDO";
        const calc = calculateShiftWithTimes(
          emp.baseSalary,
          log.startTime1,
          log.endTime1,
          isPartido ? log.startTime2 : null,
          isPartido ? log.endTime2 : null,
          log.isHoliday
        );

        const block1 = splitDayAndNightMinutes(log.startTime1, log.endTime1);
        const block2 =
          isPartido && log.startTime2 && log.endTime2
            ? splitDayAndNightMinutes(log.startTime2, log.endTime2)
            : { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };

        const totalDayMinutes = block1.dayMinutes + block2.dayMinutes;
        const totalNightMinutes = block1.nightMinutes + block2.nightMinutes;
        const standardMinutes = 480;

        let regDayMinutes = 0;
        let regNightMinutes = 0;
        if (calc.totalMinutes <= standardMinutes) {
          regDayMinutes = totalDayMinutes;
          regNightMinutes = totalNightMinutes;
        } else {
          regDayMinutes = Math.min(totalDayMinutes, standardMinutes);
          regNightMinutes = Math.min(totalNightMinutes, standardMinutes - regDayMinutes);
        }

        const otDayMinutes = Math.max(0, totalDayMinutes - regDayMinutes);
        const otNightMinutes = Math.max(0, totalNightMinutes - regNightMinutes);

        const hed = Math.round((otDayMinutes / 60) * 100) / 100;
        const hen = Math.round((otNightMinutes / 60) * 100) / 100;
        const rn = calc.regularNightHours;

        empTotalHoras += log.hoursWorked;
        empTotalHED += hed;
        empTotalHEN += hen;
        empTotalRN += rn;
        empTotalPago += log.totalPayment;

        empRows.push([
          new Date(log.date).toLocaleDateString("es-CO", { timeZone: "UTC" }),
          log.shiftType,
          log.startTime1,
          log.endTime1,
          log.startTime2 || "-",
          log.endTime2 || "-",
          log.hoursWorked,
          hed > 0 ? hed : "-",
          hen > 0 ? hen : "-",
          rn > 0 ? rn : "-",
          log.isHoliday ? "SÍ (1.90x)" : "NO",
          log.isClosed ? "🔒 CERRADO" : "ABIERTO",
          log.authorizedBy,
          log.totalPayment,
        ]);
      });
    }

    empRows.push([
      "TOTALES TURNOS",
      "-",
      "-",
      "-",
      "-",
      "-",
      Math.round(empTotalHoras * 100) / 100,
      Math.round(empTotalHED * 100) / 100,
      Math.round(empTotalHEN * 100) / 100,
      Math.round(empTotalRN * 100) / 100,
      "-",
      "-",
      "-",
      empTotalPago,
    ]);

    const empSheet = XLSX.utils.aoa_to_sheet(empRows);
    empSheet["!cols"] = [
      { wch: 14 }, // Fecha
      { wch: 12 }, // Turno
      { wch: 12 }, // Entrada 1
      { wch: 12 }, // Salida 1
      { wch: 18 }, // Entrada 2
      { wch: 18 }, // Salida 2
      { wch: 16 }, // Horas Trabajadas
      { wch: 18 }, // HED
      { wch: 18 }, // HEN
      { wch: 18 }, // RN
      { wch: 18 }, // Festivo
      { wch: 16 }, // Estado
      { wch: 22 }, // Autorizado
      { wch: 20 }, // Total Pago
    ];

    XLSX.utils.book_append_sheet(workbook, empSheet, candidateName);
  });

  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }) as Uint8Array;
}
