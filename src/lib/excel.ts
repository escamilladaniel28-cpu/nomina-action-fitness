import * as XLSX from "xlsx-js-style";
import { WorkLog } from "@/types/payroll";
import { calculateDetailedShiftHours } from "./calculations";
import { isNextDayHolidayOrSunday } from "./constants";

function formatRole(role?: string | null): string {
  if (!role) return "Coach";
  const r = role.toUpperCase();
  if (r === "COACH") return "Coach";
  if (r === "COACH_PRO") return "Coach Pro";
  if (r === "ASEADOR") return "Aseador";
  if (r === "ASESOR") return "Asesor";
  return role;
}

function formatExcelDate(dateVal: string | Date): string {
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export function formatTime12h(timeStr?: string | null): string {
  if (!timeStr || timeStr === "00:00") return "";
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) return timeStr;
  const hours24 = parseInt(parts[0], 10);
  const minutes = parts[1].padStart(2, "0");
  if (isNaN(hours24)) return timeStr;

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  return `${hours12}:${minutes}${period}`;
}

export function generatePayrollExcelBuffer(
  workLogs: WorkLog[],
  _monthLabel?: string,
  _locationTitle?: string,
  elaboratedBy?: string
): Uint8Array {
  const sedeText = _locationTitle ? `SEDE: ${_locationTitle}` : "SEDE: VIVA BARRANQUILLA";
  const mesText = _monthLabel ? `MES: ${_monthLabel.toUpperCase()}` : "MES: NOVIEMBRE";
  const elaborador = elaboratedBy?.trim() || "Angelica muñoz";
  const fechaElaboracion = formatExcelDate(new Date());

  // Fila 1: ABC CORPORATION (A1) y REGISTRO DE TRABAJO SUPLEMENTARIO (F1:P1)
  const row1 = [
    "ABC CORPORATION",
    "", "", "", "",
    "REGISTRO DE TRABAJO SUPLEMENTARIO",
    "", "", "", "", "", "", "", "", "", ""
  ];

  // Fila 2: SEDE
  const row2 = [
    sedeText,
    "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
  ];

  // Fila 3: MES
  const row3 = [
    mesText,
    "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
  ];

  // Fila 4: Espacio / Separador limpio
  const emptyRow = [
    "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
  ];

  // Fila 5: Encabezados Nivel 1 (Agrupación H5:K5 y L5:O5)
  const headerRow1 = [
    "",                                // Col A (0)
    "",                                // Col B (1)
    "",                                // Col C (2)
    "",                                // Col D (3)
    "",                                // Col E (4)
    "",                                // Col F (5)
    "",                                // Col G (6)
    "N° de Horas",                     // Col H (7) - Merge H5:K5
    "",                                // Col I (8)
    "",                                // Col J (9)
    "",                                // Col K (10)
    "RECARGOS",                        // Col L (11) - Merge L5:O5
    "",                                // Col M (12)
    "",                                // Col N (13)
    "",                                // Col O (14)
    "",                                // Col P (15)
  ];

  // Fila 6: Sub-cabeceras
  const headerRow2 = [
    "FECHA",                           // Col A (0)
    "NOMBRE DEL COLABORADOR",          // Col B (1)
    "CÉDULA",                          // Col C (2)
    "HORA DE ENTRADA",                 // Col D (3)
    "HORA DE SALIDA",                  // Col E (4)
    "FIRMA DEL COLABORADOR",           // Col F (5)
    "Actividad Desarrollada (Cargo)",  // Col G (6)
    "HORA EXTRA DIURNA",               // Col H (7)
    "HORA EXTRA NOCTURNA",             // Col I (8)
    "HORA EXTRA DIURNA FESTIVA",       // Col J (9)
    "HORA EXTRA NOCTURNA FESTIVA",     // Col K (10)
    "FESTIVO",                         // Col L (11)
    "DIURNO ORDINARIO",                // Col M (12)
    "NOCTURNO ORDINARIO",              // Col N (13)
    "NOCTURNO FESTIVO",                // Col O (14)
    "PERSONA QUE AUT",                 // Col P (15)
  ];

  const sortedLogs = [...workLogs].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateA - dateB;
    return (a.employee?.name || "").localeCompare(b.employee?.name || "");
  });

  const dataRows: (string | number)[][] = [];

  sortedLogs.forEach((log: any) => {
    const isPartido = log.shiftType === "PARTIDO";
    const isDescanso = log.shiftType === "DESCANSO";

    let horaEntrada = "";
    let horaSalida = "";

    if (isDescanso) {
      horaEntrada = "DESCANSO";
      horaSalida = "DESCANSO";
    } else if (isPartido) {
      const p1Start = formatTime12h(log.startTime1);
      const p1End = formatTime12h(log.endTime1);
      const p2Start = formatTime12h(log.startTime2);
      const p2End = formatTime12h(log.endTime2);
      horaEntrada = `${p1Start} - ${p1End} / ${p2Start} - ${p2End}`;
      horaSalida = "";
    } else {
      horaEntrada = formatTime12h(log.startTime1);
      horaSalida = formatTime12h(log.endTime1);
    }

    const actividadDesarrollada = formatRole(log.employee?.role);

    const isNextDayHoliday = isNextDayHolidayOrSunday(log.date);
    const hours = calculateDetailedShiftHours(
      log.startTime1,
      log.endTime1,
      isPartido ? log.startTime2 : null,
      isPartido ? log.endTime2 : null,
      Boolean(log.isHoliday),
      isNextDayHoliday
    );

    const extraDay = (log.extraDayHours ?? hours.extraDayHours) || 0;
    const extraNight = (log.extraNightHours ?? hours.extraNightHours) || 0;
    const extraHolidayDay = (log.extraHolidayDayHours ?? hours.extraHolidayDayHours) || 0;
    const extraHolidayNight = (log.extraHolidayNightHours ?? hours.extraHolidayNightHours) || 0;
    const holidayDay = (log.holidayDayHours ?? hours.holidayDayHours) || 0;
    const regular = (log.regularHours ?? hours.regularHours) || 0;
    const nightSurcharge = (log.nightSurchargeHours ?? hours.nightSurchargeHours) || 0;
    const holidayNight = (log.holidayNightHours ?? hours.holidayNightHours) || 0;

    const fechaFormatted = formatExcelDate(log.date);
    const nombreColaborador = log.employee?.name || "";
    const cedula = log.employee?.documentNumber || "";
    const personaAutoriza = log.authorizedBy?.trim() ? log.authorizedBy.trim() : "Gerencia / Coordinación";

    dataRows.push([
      fechaFormatted,
      nombreColaborador,
      cedula,
      horaEntrada,
      horaSalida,
      "", // FIRMA DEL COLABORADOR (vacía para firma manual en papel)
      actividadDesarrollada,
      extraDay > 0 ? Math.round(extraDay * 100) / 100 : "",
      extraNight > 0 ? Math.round(extraNight * 100) / 100 : "",
      extraHolidayDay > 0 ? Math.round(extraHolidayDay * 100) / 100 : "",
      extraHolidayNight > 0 ? Math.round(extraHolidayNight * 100) / 100 : "",
      holidayDay > 0 ? Math.round(holidayDay * 100) / 100 : "",
      regular > 0 ? Math.round(regular * 100) / 100 : "",
      nightSurcharge > 0 ? Math.round(nightSurcharge * 100) / 100 : "",
      holidayNight > 0 ? Math.round(holidayNight * 100) / 100 : "",
      personaAutoriza,
    ]);
  });

  // 1. Declarar variables para cada columna de totales (suma manual estricta en JavaScript)
  let totalHed = 0;
  let totalHen = 0;
  let totalHedf = 0;
  let totalHenf = 0;
  let totalFestivo = 0;
  let totalDiurno = 0;
  let totalNocturno = 0;
  let totalNocturnoFestivo = 0;

  // 2. Recorrer el array de datos (dataRows) y sumar manualmente cada valor numérico
  for (const r of dataRows) {
    if (typeof r[7] === "number" && !isNaN(r[7])) totalHed += r[7];
    if (typeof r[8] === "number" && !isNaN(r[8])) totalHen += r[8];
    if (typeof r[9] === "number" && !isNaN(r[9])) totalHedf += r[9];
    if (typeof r[10] === "number" && !isNaN(r[10])) totalHenf += r[10];
    if (typeof r[11] === "number" && !isNaN(r[11])) totalFestivo += r[11];
    if (typeof r[12] === "number" && !isNaN(r[12])) totalDiurno += r[12];
    if (typeof r[13] === "number" && !isNaN(r[13])) totalNocturno += r[13];
    if (typeof r[14] === "number" && !isNaN(r[14])) totalNocturnoFestivo += r[14];
  }

  const round2 = (val: number) => Math.round(val * 100) / 100;
  const finalHed = round2(totalHed);
  const finalHen = round2(totalHen);
  const finalHedf = round2(totalHedf);
  const finalHenf = round2(totalHenf);
  const finalFestivo = round2(totalFestivo);
  const finalDiurno = round2(totalDiurno);
  const finalNocturno = round2(totalNocturno);
  const finalNocturnoFestivo = round2(totalNocturnoFestivo);

  // 3. Escribir el resultado numérico exacto (no string, no fórmula) o celda vacía ("") si da 0
  const totalRow: (string | number)[] = [
    "TOTALES",
    "",
    "",
    "",
    "",
    "",
    "",
    finalHed > 0 ? finalHed : "",
    finalHen > 0 ? finalHen : "",
    finalHedf > 0 ? finalHedf : "",
    finalHenf > 0 ? finalHenf : "",
    finalFestivo > 0 ? finalFestivo : "",
    finalDiurno > 0 ? finalDiurno : "",
    finalNocturno > 0 ? finalNocturno : "",
    finalNocturnoFestivo > 0 ? finalNocturnoFestivo : "",
    "",
  ];

  const footerRow1: (string | number)[] = [
    `PERSONA QUE ELABORA EL REPORTE: ${elaborador}`,
    "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
  ];

  const footerRow2: (string | number)[] = [
    `FECHA DE ELABORACIÓN DEL REPORTE: ${fechaElaboracion}`,
    "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
  ];

  const allRows: (string | number)[][] = [
    row1,
    row2,
    row3,
    emptyRow,
    headerRow1,
    headerRow2,
    ...dataRows,
    totalRow,
    emptyRow,
    emptyRow,
    footerRow1,
    footerRow2,
  ];

  const totalRowIndex = 6 + dataRows.length;
  const footerRow1Index = totalRowIndex + 3;
  const footerRow2Index = totalRowIndex + 4;
  const worksheet = XLSX.utils.aoa_to_sheet(allRows);

  // Asegurar que todas las celdas de la tabla existan para recibir estilos y bordes
  for (let R = 4; R <= totalRowIndex; ++R) {
    for (let C = 0; C <= 15; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
      if (!worksheet[cellAddress]) {
        worksheet[cellAddress] = { t: "s", v: "" };
      }
    }
  }

  // Definición de bordes finos
  const borderThin = {
    top: { style: "thin", color: { rgb: "000000" } },
    bottom: { style: "thin", color: { rgb: "000000" } },
    left: { style: "thin", color: { rgb: "000000" } },
    right: { style: "thin", color: { rgb: "000000" } },
  };

  // Estilos
  const companyTitleStyle = {
    font: { name: "Calibri", sz: 16, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "left", vertical: "center" },
  };

  const metaLeftStyle = {
    font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "left", vertical: "center" },
  };

  const titleStyle = {
    font: { name: "Calibri", sz: 13, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
  };

  const footerStyle = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "left", vertical: "center" },
  };

  const groupHeaderStyle = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: borderThin,
    fill: { fgColor: { rgb: "E9ECEF" } },
  };

  const subHeaderStyle = {
    font: { name: "Calibri", sz: 9, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: borderThin,
    fill: { fgColor: { rgb: "F1F3F5" } },
  };

  const dataCenterStyle = {
    font: { name: "Calibri", sz: 10, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: borderThin,
  };

  const dataLeftStyle = {
    font: { name: "Calibri", sz: 10, color: { rgb: "000000" } },
    alignment: { horizontal: "left", vertical: "center" },
    border: borderThin,
  };

  const dataNumberStyle = {
    font: { name: "Calibri", sz: 10, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: borderThin,
    numFmt: "0.00",
  };

  const totalLabelStyle = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: borderThin,
    fill: { fgColor: { rgb: "E9ECEF" } },
  };

  const totalNumberStyle = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: borderThin,
    fill: { fgColor: { rgb: "E9ECEF" } },
    numFmt: "0.00",
  };

  // Aplicación de estilos celda por celda
  for (let R = 0; R <= footerRow2Index; ++R) {
    for (let C = 0; C <= 15; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = worksheet[cellAddress];
      if (!cell) continue;

      if (R === 0) {
        if (C === 0) cell.s = companyTitleStyle;
        else if (C >= 5) cell.s = titleStyle;
      } else if (R === 1 || R === 2) {
        if (C === 0) cell.s = metaLeftStyle;
      } else if (R === 3) {
        continue;
      } else if (R === 4) {
        // Fila 5: N° de Horas (H5:K5) y RECARGOS (L5:O5)
        if (C >= 7 && C <= 14) {
          cell.s = groupHeaderStyle;
        }
      } else if (R === 5) {
        // Fila 6: Sub-cabeceras
        cell.s = subHeaderStyle;
      } else if (R === totalRowIndex) {
        // Fila Final de TOTALES: valores numéricos exactos calculados manualmente en JavaScript (sin fórmulas de Excel)
        if (C <= 6 || C === 15) {
          cell.s = totalLabelStyle;
        } else {
          delete cell.f;
          if (typeof cell.v === "number" && cell.v > 0) {
            cell.t = "n";
            cell.s = totalNumberStyle;
          } else {
            cell.t = "s";
            cell.v = "";
            cell.s = totalLabelStyle;
          }
        }
      } else if (R === footerRow1Index || R === footerRow2Index) {
        if (C === 0) cell.s = footerStyle;
      } else if (R > 5 && R < totalRowIndex) {
        // Filas de datos
        if (C === 2) {
          // Cédula: forzar formato texto para evitar notación científica
          cell.t = "s";
          cell.z = "@";
          cell.s = { ...dataCenterStyle, numFmt: "@" };
        } else if (C === 1 || C === 15) {
          cell.s = dataLeftStyle;
        } else if (C >= 7 && C <= 14) {
          if (typeof cell.v === "number") {
            cell.s = dataNumberStyle;
          } else {
            cell.s = dataCenterStyle;
          }
        } else {
          cell.s = dataCenterStyle;
        }
      }
    }
  }

  // Merges (Combinación de Celdas)
  worksheet["!merges"] = [
    // Fila 1: ABC CORPORATION (A1:D1) y REGISTRO DE TRABAJO SUPLEMENTARIO (F1:P1)
    { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
    { s: { r: 0, c: 5 }, e: { r: 0, c: 15 } },
    // Fila 2 y 3: SEDE y MES
    { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 4 } },

    // Fila 5: Agrupación N° de Horas (H5 a K5)
    { s: { r: 4, c: 7 }, e: { r: 4, c: 10 } },

    // Fila 5: Agrupación RECARGOS (L5 a O5)
    { s: { r: 4, c: 11 }, e: { r: 4, c: 14 } },

    // Fila Final de Totales (A a G)
    { s: { r: totalRowIndex, c: 0 }, e: { r: totalRowIndex, c: 6 } },

    // Pie de página
    { s: { r: footerRow1Index, c: 0 }, e: { r: footerRow1Index, c: 6 } },
    { s: { r: footerRow2Index, c: 0 }, e: { r: footerRow2Index, c: 6 } },
  ];

  // Anchos de Columna Óptimos
  worksheet["!cols"] = [
    { wch: 13 }, // Col A: Fecha
    { wch: 28 }, // Col B: NOMBRE DEL COLABORADOR
    { wch: 14 }, // Col C: CÉDULA
    { wch: 32 }, // Col D: HORA DE ENTRADA (espacio para turno partido en formato 12h AM/PM)
    { wch: 15 }, // Col E: HORA DE SALIDA
    { wch: 22 }, // Col F: FIRMA DEL COLABORADOR
    { wch: 22 }, // Col G: Actividad Desarrollada (Cargo)
    { wch: 16 }, // Col H: HORA EXTRA DIURNA
    { wch: 16 }, // Col I: HORA EXTRA NOCTURNA
    { wch: 18 }, // Col J: HORA EXTRA DIURNA FESTIVA
    { wch: 18 }, // Col K: HORA EXTRA NOCTURNA FESTIVA
    { wch: 12 }, // Col L: FESTIVO
    { wch: 16 }, // Col M: DIURNO ORDINARIO
    { wch: 16 }, // Col N: NOCTURNO ORDINARIO
    { wch: 16 }, // Col O: NOCTURNO FESTIVO
    { wch: 24 }, // Col P: PERSONA QUE AUTORIZA
  ];

  // Altura de Filas
  worksheet["!rows"] = [
    { hpt: 26 }, // Fila 1: ABC CORPORATION / REGISTRO DE TRABAJO SUPLEMENTARIO
    { hpt: 18 }, // Fila 2: SEDE
    { hpt: 18 }, // Fila 3: MES
    { hpt: 10 }, // Fila 4: Vacía
    { hpt: 20 }, // Fila 5: Encabezados Nivel 1 (N° de Horas, RECARGOS)
    { hpt: 28 }, // Fila 6: Sub-cabeceras
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "TRABAJO SUPLEMENTARIO");

  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
