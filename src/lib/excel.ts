import * as XLSX from "xlsx";
import { WorkLog } from "@/types/payroll";

export function generatePayrollExcelBuffer(
  workLogs: WorkLog[],
  monthLabel: string = "OCTUBRE 2026",
  locationTitle: string = "ACTION FITNESS BARRANQUILLA"
): Uint8Array {
  // Encabezado institucional solicitado
  const titleRow = [`${locationTitle.toUpperCase()} - REGISTRO DE TRABAJO SUPLEMENTARIO`];
  const subTitleRow = [`PERÍODO: ${monthLabel.toUpperCase()}`];
  const emptyRow: string[] = [];

  // Columnas exactas solicitadas con Centro de Costos / Sede
  const headers = [
    "Fecha",
    "Sede (Centro de Costos)",
    "Nombre",
    "Cédula",
    "Hora Entrada",
    "Hora Salida",
    "Actividad (Rol)",
    "HED (Horas Extras Diurnas)",
    "HEN (Nocturnas)",
    "Festivo",
    "Total Horas",
    "Total a Pagar",
    "Persona que Autoriza",
  ];

  const rows: (string | number)[][] = [titleRow, subTitleRow, emptyRow, headers];

  let totalHED = 0;
  let totalHEN = 0;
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

    const hed = log.hoursWorked > 8 ? Math.round((log.hoursWorked - 8) * 100) / 100 : 0;
    const hen = 0; // Turnos diurnos estándar; si supera jornada nocturna se registraría aquí

    totalHED += hed;
    totalHEN += hen;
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
      log.isHoliday ? "SÍ (1.90x)" : "NO",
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
    "-",
    Math.round(totalHoras * 100) / 100,
    totalPago,
    "-",
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  // Anchos de columnas
  worksheet["!cols"] = [
    { wch: 13 }, // Fecha
    { wch: 25 }, // Nombre
    { wch: 15 }, // Cédula
    { wch: 32 }, // Hora Entrada (permite ver bloque partido)
    { wch: 16 }, // Hora Salida
    { wch: 16 }, // Actividad (Rol)
    { wch: 18 }, // HED
    { wch: 16 }, // HEN
    { wch: 14 }, // Festivo
    { wch: 14 }, // Total Horas
    { wch: 18 }, // Total a Pagar
    { wch: 26 }, // Persona que Autoriza
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Trabajo Suplementario");

  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
