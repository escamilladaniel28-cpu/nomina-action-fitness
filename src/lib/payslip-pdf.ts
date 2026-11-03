import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface PaySlipData {
  location?: {
    name: string;
    costCenterCode: string;
  };
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    role: string;
    baseSalary: number;
    hourlyRate: number;
  };
  period: {
    type: "QUINCENA_1" | "QUINCENA_2" | "MES_COMPLETO";
    label: string; // ej. "Quincena 1 (01 al 15 de Octubre 2026)"
    startDateStr: string;
    endDateStr: string;
    settlementDate: string; // Fecha Liquidación
    printDate: string;      // Fecha Impresión
  };
  earnings: {
    basicSalary: number;     // Básico Quincenal o Mensual
    supplementaryPay: number; // Turnos / Horas extras y recargos
    supplementaryHours: number;
    nightHours?: number; // Horas de recargo nocturno (ej. 26)
    nightSurchargePay?: number; // Valor liquidado recargo nocturno (ej. 75873)
    nightHoursFormatted?: string; // ej. "26 hrs" o "37h 20m"
    dayHoursFormatted?: string;   // ej. "145h 20m"
    transportAllowance: number; // Auxilio Transporte (No salarial)
    transportDays?: number;     // Días liquidados de auxilio de transporte
    mobilityAllowance?: number; // Auxilio de Movilidad (No salarial / Excluido IBC)
    holidayPay?: number;        // DOMINICAL/FESTI (1.90x / Suma a IBC)
    holidayHours?: number;      // Horas Dominical/Festi
    auxilioMonta?: number;      // Auxilio de Monta (No salarial)
    completarTurno?: number;    // Completar Turno en COP (No salarial)
    completarTurnoHours?: string | number; // Horas registradas para constancia (ej. 15.00)
    disabilityPay: number;      // Incapacidades (Suma a IBC)
    bonuses?: number;           // Compatibilidad
    totalEarnings: number;      // Total Devengado
  };
  deductions: {
    healthContribution: number;  // EPS 4%
    pensionContribution: number; // AFP 4%
    otherDeductions: number;     // Otras Deducciones
    totalDeductions: number;     // Total Deducido
    ibcBase?: number;            // Base IBC (Salud y Pensión)
  };
  netPay: number; // Total Devengado - Total Deducciones
}

export function generateActionFitnessPaySlipPDF(data: PaySlipData) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt

  // 1. BANNER INSTITUCIONAL ACTION FITNESS
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 75, "F");

  // Barra de acento amarillo/dorado
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(0, 75, pageWidth, 4, "F");

  // Logo / Título
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text("ACTION FITNESS", 40, 42);

  const locName = data.location?.name || "CC Viva";
  const costCode = data.location?.costCenterCode || "046";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(`SEDE ${locName.toUpperCase()} • NIT: 900.852.147-3`, 40, 58);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(245, 158, 11); // amber-400
  doc.text("COMPROBANTE DE PAGO DE NÓMINA", pageWidth - 40, 45, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(data.period.label.toUpperCase(), pageWidth - 40, 60, { align: "right" });

  // 2. CAJA DE DATOS DEL EMPLEADO Y PERÍODO
  let currentY = 95;

  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.roundedRect(40, currentY, pageWidth - 80, 84, 6, 6, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // slate-600

  // Columna 1
  doc.text("EMPLEADO:", 52, currentY + 18);
  doc.text("DOCUMENTO (C.C.):", 52, currentY + 34);
  doc.text("CARGO / ACTIVIDAD:", 52, currentY + 50);
  doc.text("CENTRO DE COSTOS:", 52, currentY + 66);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(data.employee.name.toUpperCase(), 155, currentY + 18);
  doc.text(data.employee.documentNumber, 155, currentY + 34);
  doc.text(data.employee.role, 155, currentY + 50);
  doc.text(`${costCode} - ${locName.toUpperCase()}`, 155, currentY + 66);

  // Columna 2
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text("BÁSICO MES:", 320, currentY + 18);
  doc.text("VALOR HORA:", 320, currentY + 34);
  doc.text("FECHA LIQUIDACIÓN:", 320, currentY + 50);
  doc.text("FECHA IMPRESIÓN:", 320, currentY + 66);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(`$${data.employee.baseSalary.toLocaleString("es-CO")} COP`, 435, currentY + 18);
  doc.text(`$${Math.round(data.employee.hourlyRate).toLocaleString("es-CO")} COP`, 435, currentY + 34);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(51, 65, 85);
  doc.text(data.period.settlementDate, 435, currentY + 50);
  doc.text(data.period.printDate, 435, currentY + 66);

  currentY += 96;

  // 3. TABLA DE DEVENGADOS Y DEDUCCIONES (LADO A LADO)
  const earningsItems = [
    [
      "Sueldo Básico del Período",
      data.period.type === "MES_COMPLETO" ? "30 días" : "15 días",
      `$${data.earnings.basicSalary.toLocaleString("es-CO")}`,
    ],
    [
      "Recargo Nocturno Ordinario (35%)",
      data.earnings.nightHours !== undefined && data.earnings.nightHours > 0
        ? `${data.earnings.nightHours} hrs`
        : data.earnings.nightHoursFormatted
        ? data.earnings.nightHoursFormatted
        : `${data.earnings.supplementaryHours} hrs`,
      `$${(data.earnings.nightSurchargePay ?? data.earnings.supplementaryPay).toLocaleString("es-CO")}`,
    ],
  ];

  if (data.earnings.holidayPay && data.earnings.holidayPay > 0) {
    const holidayHoursText = data.earnings.holidayHours
      ? `${data.earnings.holidayHours} hrs`
      : "1.90x";
    earningsItems.push([
      "DOMINICAL/FESTI",
      holidayHoursText,
      `$${data.earnings.holidayPay.toLocaleString("es-CO")}`,
    ]);
  }

  if (data.earnings.transportAllowance > 0) {
    const daysLabel = data.earnings.transportDays
      ? `${data.earnings.transportDays} días`
      : data.period.type === "MES_COMPLETO"
      ? "30 días"
      : "15 días";
    earningsItems.push([
      "Auxilio de Transporte",
      daysLabel,
      `$${data.earnings.transportAllowance.toLocaleString("es-CO")}`,
    ]);
  }

  if (data.earnings.mobilityAllowance && data.earnings.mobilityAllowance > 0) {
    earningsItems.push([
      "Auxilio de Movilidad",
      "No salarial",
      `$${data.earnings.mobilityAllowance.toLocaleString("es-CO")}`,
    ]);
  }

  // Regla Real Action Fitness: Siempre incluir fila COMPLETAR TURNO (por defecto "15.00" y "$0.00")
  const ctHoursVal = parseFloat(String(data.earnings.completarTurnoHours ?? "")) || 15;
  const ctHoursLabel = Number.isInteger(ctHoursVal) ? `${ctHoursVal}.00` : ctHoursVal.toFixed(2);
  const ctVal = data.earnings.completarTurno || 0;
  const ctValLabel = ctVal > 0 ? `$${ctVal.toLocaleString("es-CO")}` : "$0.00";

  earningsItems.push([
    "COMPLETAR TURNO",
    ctHoursLabel,
    ctValLabel,
  ]);

  if (data.earnings.auxilioMonta && data.earnings.auxilioMonta > 0) {
    earningsItems.push([
      "Auxilio de Monta",
      "No prestacional",
      `$${data.earnings.auxilioMonta.toLocaleString("es-CO")}`,
    ]);
  } else if (data.earnings.bonuses && data.earnings.bonuses > 0) {
    earningsItems.push([
      "Auxilio de Monta / Bonificación",
      "No prestacional",
      `$${data.earnings.bonuses.toLocaleString("es-CO")}`,
    ]);
  }

  if (data.earnings.disabilityPay > 0) {
    earningsItems.push([
      "Incapacidades",
      "Base Salud/Pensión",
      `$${data.earnings.disabilityPay.toLocaleString("es-CO")}`,
    ]);
  }

  const deductionsItems = [
    [
      "Aporte Salud (EPS)",
      "4.00%",
      `$${data.deductions.healthContribution.toLocaleString("es-CO")}`,
    ],
    [
      "Aporte Pensión (AFP)",
      "4.00%",
      `$${data.deductions.pensionContribution.toLocaleString("es-CO")}`,
    ],
  ];

  if (data.deductions.otherDeductions > 0) {
    deductionsItems.push([
      "Otras Deducciones / Préstamos",
      "-",
      `$${data.deductions.otherDeductions.toLocaleString("es-CO")}`,
    ]);
  }

  // Igualamos filas para alineación estética
  const maxRows = Math.max(earningsItems.length, deductionsItems.length);
  const combinedRows = [];

  for (let i = 0; i < maxRows; i++) {
    const e = earningsItems[i] || ["-", "-", "-"];
    const d = deductionsItems[i] || ["-", "-", "-"];
    combinedRows.push([e[0], e[1], e[2], d[0], d[1], d[2]]);
  }

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        { content: "DEVENGADOS", colSpan: 3, styles: { halign: "center", fillColor: [16, 185, 129] } },
        {
          content: data.deductions.ibcBase
            ? `DEDUCCIONES (Base Salud y Pensión: $${data.deductions.ibcBase.toLocaleString("es-CO")})`
            : "DEDUCCIONES",
          colSpan: 3,
          styles: { halign: "center", fillColor: [239, 68, 68] },
        },
      ],
      ["Concepto", "Base/Cant", "Valor (COP)", "Concepto", "Porcentaje", "Valor (COP)"],
    ],
    body: combinedRows,
    foot: [
      [
        "TOTAL DEVENGADO:",
        "",
        `$${data.earnings.totalEarnings.toLocaleString("es-CO")}`,
        "TOTAL DEDUCCIONES:",
        "",
        `$${data.deductions.totalDeductions.toLocaleString("es-CO")}`,
      ],
    ],
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 4.5,
      font: "helvetica",
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 140 },
      1: { cellWidth: 50, halign: "center" },
      2: { cellWidth: 67, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 140 },
      4: { cellWidth: 50, halign: "center" },
      5: { cellWidth: 68, halign: "right", fontStyle: "bold" },
    },
    margin: { left: 40, right: 40 },
  });

  // 4. CAJA DE TOTAL NETO A PAGAR
  const finalY = (doc as any).lastAutoTable.finalY + 16;

  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(40, finalY, pageWidth - 80, 48, 6, 6, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text("NETO A PAGAR EN ESTE PERÍODO:", 60, finalY + 28);

  doc.setFont("helvetica", "black");
  doc.setFontSize(16);
  doc.setTextColor(245, 158, 11); // amber-400
  doc.text(
    `$${data.netPay.toLocaleString("es-CO")} COP`,
    pageWidth - 60,
    finalY + 30,
    { align: "right" }
  );

  // 5. SECCIÓN DE FIRMAS Y CONFORMIDAD
  const signY = finalY + 100;

  doc.setDrawColor(148, 163, 184); // slate-400
  doc.setLineWidth(0.8);

  // Firma Empresa
  doc.line(60, signY, 240, signY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("ACTION FITNESS", 150, signY + 14, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Firma Autorizada / Gestión Humana", 150, signY + 26, { align: "center" });

  // Firma Empleado
  doc.line(pageWidth - 240, signY, pageWidth - 60, signY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.employee.name.toUpperCase(), pageWidth - 150, signY + 14, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`C.C. ${data.employee.documentNumber} - Recibí Conforme`, pageWidth - 150, signY + 26, {
    align: "center",
  });

  // Pie de página de validez
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Este desprendible es soporte válido de liquidación y pago de nómina de conformidad con el Código Sustantivo del Trabajo colombiano.",
    pageWidth / 2,
    signY + 65,
    { align: "center" }
  );

  const safeFileName = `Desprendible_${data.employee.name.replace(/\s+/g, "_")}_${data.period.label.replace(/\s+/g, "_")}.pdf`;
  if (typeof window !== "undefined") {
    doc.save(safeFileName);
  }
  return doc;
}
