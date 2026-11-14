import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { WorkLog } from "@/types/payroll";
import { calculateDetailedShiftHours } from "./calculations";
import { isNextDayHolidayOrSunday } from "./constants";

export function generatePayrollPDF(
  workLogs: WorkLog[],
  monthLabel: string = "Octubre 2026",
  locationTitle: string = "ACTION FITNESS BARRANQUILLA"
) {
  // Orientación horizontal (landscape) para acomodar cómodamente las 15 columnas
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  // Título institucional
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(`${locationTitle.toUpperCase()} - REGISTRO DE TRABAJO SUPLEMENTARIO`, 40, 36);

  // Subtítulo con período
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text(`PERÍODO: ${monthLabel.toUpperCase()}`, 40, 50);

  // Fecha de generación
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`Fecha de emisión: ${new Date().toLocaleDateString("es-CO")}`, 40, 62);

  // 15 Columnas exactas de la planilla manual de Action Fitness
  const tableHeaders = [
    [
      "Fecha",
      "Nombre",
      "Cédula",
      "Entrada",
      "Salida",
      "Cargo",
      "HED",
      "HEN",
      "HEDF",
      "HENF",
      "FEST.",
      "DIURNO",
      "NOCT.",
      "NOCT.F",
      "Autorizado Por",
    ],
  ];

  let sumExtraDay = 0;
  let sumExtraNight = 0;
  let sumExtraHolidayDay = 0;
  let sumExtraHolidayNight = 0;
  let sumHolidayDay = 0;
  let sumRegular = 0;
  let sumNightSurcharge = 0;
  let sumHolidayNight = 0;

  const tableBody = workLogs.map((log: WorkLog) => {
    const isPartido = log.shiftType === "PARTIDO";
    const isDescanso = log.shiftType === "DESCANSO";
    const horaEntrada = isDescanso
      ? "00:00"
      : isPartido
      ? `${log.startTime1}-${log.endTime1}/${log.startTime2}-${log.endTime2}`
      : log.startTime1;
    const horaSalida = isDescanso
      ? "00:00"
      : isPartido
      ? `${log.endTime1}/${log.endTime2}`
      : log.endTime1;
    const actividadDesarrollada = isDescanso ? "DESCANSO" : (log.employee?.role || "N/A");

    const isNextDayHoliday = isNextDayHolidayOrSunday(log.date);
    const hours = calculateDetailedShiftHours(
      log.startTime1,
      log.endTime1,
      isPartido ? log.startTime2 : null,
      isPartido ? log.endTime2 : null,
      log.isHoliday,
      isNextDayHoliday
    );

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

    return [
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
    ];
  });

  // Fila de totales
  const tableFooter = [
    [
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
    ],
  ];

  autoTable(doc, {
    head: tableHeaders,
    body: tableBody,
    foot: tableFooter,
    startY: 72,
    theme: "grid",
    styles: {
      fontSize: 7,
      cellPadding: 3,
      valign: "middle",
      halign: "center",
      overflow: "linebreak",
      font: "helvetica",
    },
    headStyles: {
      fillColor: [15, 23, 42], // slate-900
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    footStyles: {
      fillColor: [241, 245, 249], // slate-100
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 48 }, // Fecha
      1: { cellWidth: 95, halign: "left" }, // Nombre
      2: { cellWidth: 54 }, // Cédula
      3: { cellWidth: 68 }, // Entrada
      4: { cellWidth: 48 }, // Salida
      5: { cellWidth: 48 }, // Cargo
      6: { cellWidth: 32 }, // HED
      7: { cellWidth: 32 }, // HEN
      8: { cellWidth: 35 }, // HEDF
      9: { cellWidth: 35 }, // HENF
      10: { cellWidth: 38 }, // FESTIVO
      11: { cellWidth: 46 }, // DIURNO ORD.
      12: { cellWidth: 44 }, // NOCT. ORD.
      13: { cellWidth: 44 }, // NOCT. FEST.
      14: { cellWidth: 70, halign: "left" }, // Autorizado Por
    },
    margin: { top: 35, right: 25, bottom: 35, left: 25 },
  });

  const fileName = `${(locationTitle || "ACTION_FITNESS").replace(/\s+/g, "_")}_Trabajo_Suplementario_${monthLabel.replace(/\s+/g, "_")}.pdf`;
  doc.save(fileName);
}
