import * as XLSX from "xlsx";
import { WorkLog } from "@/types/payroll";
import { calculateShiftWithTimes, splitDayAndNightMinutes } from "./calculations";

export function generatePayrollExcelBuffer(
  workLogs: WorkLog[],
  monthLabel: string = "OCTUBRE 2026",
  locationTitle: string = "ACTION FITNESS BARRANQUILLA"
): Uint8Array {
  // Encabezado institucional solicitado
  const titleRow = [`${locationTitle.toUpperCase()} - REGISTRO DE TRABAJO SUPLEMENTARIO`];
  const subTitleRow = [`PERÍODO: ${monthLabel.toUpperCase()}`];
  const emptyRow: string[] = [];

  // Columnas exactas legales separadas con Centro de Costos / Sede
  const headers = [
    "Fecha",
    "Sede (Centro de Costos)",
    "Nombre",
    "Cédula",
    "Hora Entrada",
    "Hora Salida",
    "Actividad (Rol)",
    "HED (Extras Diurnas)",
    "HEN (Extras Nocturnas)",
    "RN (Recargo Nocturno)",
    "Festivo",
    "Total Horas",
    "Total a Pagar (COP)",
    "Persona que Autoriza",
  ];

  const rows: (string | number)[][] = [titleRow, subTitleRow, emptyRow, headers];

  let totalHED = 0;
  let totalHEN = 0;
  let totalRN = 0;
  let totalFestivo = 0;
  let totalHoras = 0;
  let totalPago = 0;

  workLogs.forEach((log) => {
    const isPartido = log.shiftType === "PARTIDO";
    const horaEntrada = isPartido
      ? `${log.startTime1} - ${log.endTime1} / ${log.startTime2} - ${log.endTime2}`
      : log.startTime1;
    const horaSalida = isPartido
      ? `${log.endTime1} / ${log.endTime2}`
      : log.endTime1;

    const salary = log.employee?.baseSalary || 1750905;
    const calc = calculateShiftWithTimes(
      salary,
      log.startTime1,
      log.endTime1,
      isPartido ? log.startTime2 : null,
      isPartido ? log.endTime2 : null,
      log.isHoliday
    );

    // Desglose de minutos diurnos y nocturnos para separar HED y HEN
    const block1 = splitDayAndNightMinutes(log.startTime1, log.endTime1);
    const block2 =
      isPartido && log.startTime2 && log.endTime2
        ? splitDayAndNightMinutes(log.startTime2, log.endTime2)
        : { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };

    const totalDayMinutes = block1.dayMinutes + block2.dayMinutes;
    const totalNightMinutes = block1.nightMinutes + block2.nightMinutes;
    const standardMinutes = 480; // 8 horas ordinarias máximas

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
    const rn = calc.regularNightHours; // Recargo Nocturno Ordinario (ej. 2h en turno PM)
    const festivo = log.isHoliday ? log.hoursWorked : 0;

    totalHED += hed;
    totalHEN += hen;
    totalRN += rn;
    totalFestivo += festivo;
    totalHoras += log.hoursWorked;
    totalPago += log.totalPayment;

    const sedeName = log.location?.name || log.employee?.location?.name || "CC Viva";
    const costCenter = log.location?.costCenterCode || log.employee?.location?.costCenterCode || "046";
    const sedeLabel = `${sedeName} (${costCenter})`;

    rows.push([
      new Date(log.date).toLocaleDateString("es-CO", { timeZone: "UTC" }),
      sedeLabel,
      log.employee?.name || "N/A",
      log.employee?.documentNumber || "N/A",
      horaEntrada,
      horaSalida,
      log.employee?.role || "N/A",
      hed > 0 ? hed : "-",
      hen > 0 ? hen : "-",
      rn > 0 ? rn : "-",
      log.isHoliday ? `${log.hoursWorked} (1.90x)` : "-",
      log.hoursWorked,
      log.totalPayment,
      log.authorizedBy,
    ]);
  });

  // Fila de totales
  rows.push([
    "TOTALES",
    "-",
    "-",
    "-",
    "-",
    "-",
    "-",
    Math.round(totalHED * 100) / 100,
    Math.round(totalHEN * 100) / 100,
    Math.round(totalRN * 100) / 100,
    totalFestivo > 0 ? `${Math.round(totalFestivo * 100) / 100} hrs` : "-",
    Math.round(totalHoras * 100) / 100,
    totalPago,
    "-",
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  // Anchos de columnas
  worksheet["!cols"] = [
    { wch: 13 }, // Fecha
    { wch: 25 }, // Sede (Centro de Costos)
    { wch: 25 }, // Nombre
    { wch: 15 }, // Cédula
    { wch: 28 }, // Hora Entrada (permite ver bloques partidos)
    { wch: 16 }, // Hora Salida
    { wch: 16 }, // Actividad (Rol)
    { wch: 18 }, // HED
    { wch: 18 }, // HEN
    { wch: 18 }, // RN (Recargo Nocturno)
    { wch: 15 }, // Festivo
    { wch: 14 }, // Total Horas
    { wch: 20 }, // Total a Pagar
    { wch: 26 }, // Persona que Autoriza
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Trabajo Suplementario");

  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
