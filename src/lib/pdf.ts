import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { WorkLog } from "@/types/payroll";

export function generatePayrollPDF(
  workLogs: WorkLog[],
  monthLabel: string = "Octubre 2026",
  locationTitle: string = "ACTION FITNESS BARRANQUILLA"
) {
  // Orientación horizontal (landscape) para acomodar cómodamente las columnas requeridas
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  // Título institucional con sede / centro de costos
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(`${locationTitle.toUpperCase()} - REGISTRO DE TRABAJO SUPLEMENTARIO`, 40, 38);

  // Subtítulo con período
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text(`MES: ${monthLabel.toUpperCase()}`, 40, 54);

  // Fecha de generación
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`Fecha de emisión: ${new Date().toLocaleDateString("es-CO")}`, 40, 66);

  // Definición de columnas con Sede / Centro de Costos
  const tableHeaders = [
    [
      "Fecha",
      "Sede (C.C.)",
      "Nombre",
      "Cédula",
      "Hora Entrada",
      "Hora Salida",
      "Rol",
      "HED",
      "HEN",
      "Festivo",
      "Total Horas",
      "Total a Pagar",
      "Persona que Autoriza",
    ],
  ];

  let totalHED = 0;
  let totalHEN = 0;
  let totalHoras = 0;
  let totalPago = 0;

  const tableBody = workLogs.map((log) => {
    const isPartido = log.shiftType === "PARTIDO";
    const horaEntrada = isPartido
      ? `${log.startTime1} - ${log.endTime1} / ${log.startTime2} - ${log.endTime2}`
      : log.startTime1;
    const horaSalida = isPartido
      ? `${log.endTime1} / ${log.endTime2}`
      : log.endTime1;

    const hed = log.hoursWorked > 8 ? Math.round((log.hoursWorked - 8) * 100) / 100 : 0;
    const hen = 0;

    totalHED += hed;
    totalHEN += hen;
    totalHoras += log.hoursWorked;
    totalPago += log.totalPayment;

    const sedeName = log.location?.name || log.employee?.location?.name || "CC Viva";
    const costCenter = log.location?.costCenterCode || log.employee?.location?.costCenterCode || "046";

    return [
      new Date(log.date).toLocaleDateString("es-CO", { timeZone: "UTC" }),
      `${sedeName} (${costCenter})`,
      log.employee?.name || "N/A",
      log.employee?.documentNumber || "N/A",
      horaEntrada,
      horaSalida,
      log.employee?.role || "N/A",
      hed > 0 ? `${hed}h` : "-",
      hen > 0 ? `${hen}h` : "-",
      log.isHoliday ? "SÍ (1.90x)" : "NO",
      `${log.hoursWorked} hrs`,
      `$${log.totalPayment.toLocaleString("es-CO")}`,
      log.authorizedBy,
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
      "-",
      totalHED > 0 ? `${Math.round(totalHED * 100) / 100}h` : "-",
      totalHEN > 0 ? `${Math.round(totalHEN * 100) / 100}h` : "-",
      "-",
      `${Math.round(totalHoras * 100) / 100} hrs`,
      `$${totalPago.toLocaleString("es-CO")}`,
      "-",
    ],
  ];

  autoTable(doc, {
    head: tableHeaders,
    body: tableBody,
    foot: tableFooter,
    startY: 75,
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 4,
      valign: "middle",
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
      0: { cellWidth: 50, halign: "center" }, // Fecha
      1: { cellWidth: 95 },                   // Nombre
      2: { cellWidth: 60, halign: "center" }, // Cédula
      3: { cellWidth: 125, halign: "center" },// Hora Entrada (con turno partido)
      4: { cellWidth: 65, halign: "center" }, // Hora Salida
      5: { cellWidth: 60, halign: "center" }, // Rol
      6: { cellWidth: 40, halign: "center" }, // HED
      7: { cellWidth: 35, halign: "center" }, // HEN
      8: { cellWidth: 55, halign: "center" }, // Festivo
      9: { cellWidth: 50, halign: "center" }, // Total Horas
      10: { cellWidth: 70, halign: "right" }, // Total a Pagar
      11: { cellWidth: 90 },                  // Persona que Autoriza
    },
    margin: { top: 40, right: 30, bottom: 40, left: 30 },
  });

  const fileName = `VIVA_BARRANQUILLA_Trabajo_Suplementario_${monthLabel.replace(/\s+/g, "_")}.pdf`;
  doc.save(fileName);
}
