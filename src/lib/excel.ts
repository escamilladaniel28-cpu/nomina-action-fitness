import * as XLSX from "xlsx";
import { WorkLog } from "@/types/payroll";
import { calculateDetailedShiftHours } from "./calculations";

export function generatePayrollExcelBuffer(
  workLogs: WorkLog[],
  monthLabel: string = "OCTUBRE 2026",
  locationTitle: string = "ACTION FITNESS BARRANQUILLA"
): Uint8Array {
  // Encabezado institucional solicitado
  const titleRow = [`${locationTitle.toUpperCase()} - REGISTRO DE TRABAJO SUPLEMENTARIO`];
  const subTitleRow = [`PERÍODO: ${monthLabel.toUpperCase()}`];
  const emptyRow: string[] = [];

  // 15 Columnas exactas de la planilla física oficial de Action Fitness
  const headers = [
    "Fecha",
    "Nombre del Colaborador",
    "Cédula",
    "Hora Entrada",
    "Hora Salida",
    "Actividad Desarrollada (Cargo)",
    "HORA EXTRA DIURNA",
    "HORA EXTRA NOCTURNA",
    "HORA EXTRA DIURNA FESTIVA",
    "HORA EXTRA NOCTURNA FESTIVA",
    "FESTIVO",
    "DIURNO ORDINARIO",
    "NOCTURNO ORDINARIO",
    "NOCTURNO FESTIVO",
    "Persona que Autoriza",
    "Modificado Por",
  ];

  const rows: (string | number)[][] = [titleRow, subTitleRow, emptyRow, headers];

  let sumExtraDay = 0;
  let sumExtraNight = 0;
  let sumExtraHolidayDay = 0;
  let sumExtraHolidayNight = 0;
  let sumHolidayDay = 0;
  let sumRegular = 0;
  let sumNightSurcharge = 0;
  let sumHolidayNight = 0;

  workLogs.forEach((log: any) => {
    const isPartido = log.shiftType === "PARTIDO";
    const isDescanso = log.shiftType === "DESCANSO";
    const horaEntrada = isDescanso
      ? "00:00"
      : isPartido
      ? `${log.startTime1} - ${log.endTime1} / ${log.startTime2} - ${log.endTime2}`
      : log.startTime1;
    const horaSalida = isDescanso
      ? "00:00"
      : isPartido
      ? `${log.endTime1} / ${log.endTime2}`
      : log.endTime1;
    const actividadDesarrollada = isDescanso ? "DESCANSO" : (log.employee?.role || "N/A");

    // Cálculo dinámico de las 8 categorías legales exactas de horas
    const hours = calculateDetailedShiftHours(
      log.startTime1,
      log.endTime1,
      isPartido ? log.startTime2 : null,
      isPartido ? log.endTime2 : null,
      log.isHoliday
    );

    // Usa las propiedades del log si existen, o el cálculo dinámico del motor
    const extraDayHours = log.extraDayHours ?? hours.extraDayHours;
    const extraNightHours = log.extraNightHours ?? hours.extraNightHours;
    const extraHolidayDayHours = log.extraHolidayDayHours ?? hours.extraHolidayDayHours;
    const extraHolidayNightHours = log.extraHolidayNightHours ?? hours.extraHolidayNightHours;
    const holidayDayHours = log.holidayDayHours ?? hours.holidayDayHours;
    const regularHours = log.regularHours ?? hours.regularHours;
    const nightSurchargeHours = log.nightSurchargeHours ?? hours.nightSurchargeHours;
    const holidayNightHours = log.holidayNightHours ?? hours.holidayNightHours;

    sumExtraDay += extraDayHours;
    sumExtraNight += extraNightHours;
    sumExtraHolidayDay += extraHolidayDayHours;
    sumExtraHolidayNight += extraHolidayNightHours;
    sumHolidayDay += holidayDayHours;
    sumRegular += regularHours;
    sumNightSurcharge += nightSurchargeHours;
    sumHolidayNight += holidayNightHours;

    rows.push([
      new Date(log.date).toLocaleDateString("es-CO", { timeZone: "UTC" }),
      log.employee?.name || "N/A",
      log.employee?.documentNumber || "N/A",
      horaEntrada,
      horaSalida,
      actividadDesarrollada,
      extraDayHours > 0 ? extraDayHours : "-",
      extraNightHours > 0 ? extraNightHours : "-",
      extraHolidayDayHours > 0 ? extraHolidayDayHours : "-",
      extraHolidayNightHours > 0 ? extraHolidayNightHours : "-",
      holidayDayHours > 0 ? holidayDayHours : "-",
      regularHours > 0 ? regularHours : "-",
      nightSurchargeHours > 0 ? nightSurchargeHours : "-",
      holidayNightHours > 0 ? holidayNightHours : "-",
      log.authorizedBy || "-",
      log.updatedBy || "-",
    ]);
  });

  // Fila de totales al final de la planilla
  rows.push([
    "TOTALES",
    "-",
    "-",
    "-",
    "-",
    "-",
    sumExtraDay > 0 ? Math.round(sumExtraDay * 100) / 100 : "-",
    sumExtraNight > 0 ? Math.round(sumExtraNight * 100) / 100 : "-",
    sumExtraHolidayDay > 0 ? Math.round(sumExtraHolidayDay * 100) / 100 : "-",
    sumExtraHolidayNight > 0 ? Math.round(sumExtraHolidayNight * 100) / 100 : "-",
    sumHolidayDay > 0 ? Math.round(sumHolidayDay * 100) / 100 : "-",
    sumRegular > 0 ? Math.round(sumRegular * 100) / 100 : "-",
    sumNightSurcharge > 0 ? Math.round(sumNightSurcharge * 100) / 100 : "-",
    sumHolidayNight > 0 ? Math.round(sumHolidayNight * 100) / 100 : "-",
    "-",
    "-",
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  // Anchos de columna óptimos
  worksheet["!cols"] = [
    { wch: 13 }, // 1. Fecha
    { wch: 28 }, // 2. Nombre del Colaborador
    { wch: 15 }, // 3. Cédula
    { wch: 28 }, // 4. Hora Entrada
    { wch: 16 }, // 5. Hora Salida
    { wch: 20 }, // 6. Actividad Desarrollada (Cargo)
    { wch: 20 }, // 7. HORA EXTRA DIURNA
    { wch: 20 }, // 8. HORA EXTRA NOCTURNA
    { wch: 24 }, // 9. HORA EXTRA DIURNA FESTIVA
    { wch: 26 }, // 10. HORA EXTRA NOCTURNA FESTIVA
    { wch: 14 }, // 11. FESTIVO
    { wch: 20 }, // 12. DIURNO ORDINARIO
    { wch: 22 }, // 13. NOCTURNO ORDINARIO
    { wch: 20 }, // 14. NOCTURNO FESTIVO
    { wch: 26 }, // 15. Persona que Autoriza
    { wch: 28 }, // 16. Modificado Por
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Planilla Action Fitness");

  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
