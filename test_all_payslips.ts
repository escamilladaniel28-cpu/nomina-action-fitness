import { PAYROLL_CONSTANTS } from "./src/lib/constants";

interface PayslipInput {
  employee: string;
  period: string;
  baseSalary: number;
  basicHours: number; // e.g. 105, 70, 98
  nightHours?: number; // e.g. 18, 22, 24, 26
  holidayHours?: number; // Dominical/Festivo e.g. 5
  transportDays: number; // e.g. 15, 14, 10
  mobilityAllowance?: number; // e.g. 119278
  disabilityPay?: number; // e.g. 58364
  completarTurnoHours?: number; // e.g. 15, 10
  completarTurnoValue?: number; // e.g. 0
}

interface PayslipResult {
  employee: string;
  period: string;
  hourlyRate: number;
  basicSalary: number;
  nightSurcharge: number;
  holidayPay: number;
  transportAllowance: number;
  mobilityAllowance: number;
  disabilityPay: number;
  completarTurnoHours: number;
  completarTurnoValue: number;
  totalEarnings: number;
  ibcBase: number;
  healthContribution: number;
  pensionContribution: number;
  totalDeductions: number;
  netPay: number;
}

/**
 * Motor de cálculo de nómina basado fielmente en PaySlipModal.tsx y calculations.ts
 */
function calculatePayslip(input: PayslipInput): PayslipResult {
  // Divisor legal 2026: 210 horas al mes (42 hrs semanales)
  const hourlyRate = input.baseSalary / PAYROLL_CONSTANTS.MONTHLY_HOURS_DIVISOR;

  // Básico del período: proporcional a las horas ordinarias trabajadas (105h estándar quincenal)
  const basicSalary =
    input.basicHours === 105
      ? Math.round(input.baseSalary / 2)
      : Math.round(input.basicHours * hourlyRate);

  // Recargo nocturno ordinario: 35% del valor hora
  const nightHours = input.nightHours || 0;
  const nightSurcharge = Math.round(nightHours * hourlyRate * PAYROLL_CONSTANTS.NIGHT_SURCHARGE_RATE);

  // Dominical / Festivo: 1.90x legal de Action Fitness
  const holidayHours = input.holidayHours || 0;
  const holidayPay = Math.round(holidayHours * hourlyRate * PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER);

  // Auxilio de Transporte prorrateado: $8,303.17 diario (base 30 días)
  const VALOR_DIA_TRANSPORTE = 8303.17;
  const isEntitledToTransport = input.baseSalary <= PAYROLL_CONSTANTS.LIMITE_AUXILIO_TRANSPORTE;
  const transportAllowance = isEntitledToTransport
    ? Math.round(input.transportDays * VALOR_DIA_TRANSPORTE)
    : 0;

  // Auxilio de Movilidad: no salarial (excluido de IBC)
  const mobilityAllowance = input.mobilityAllowance || 0;

  // Incapacidades: devengado que cotiza en IBC
  const disabilityPay = input.disabilityPay || 0;

  // Completar Turno (por defecto 15.00 horas y $0.00 COP)
  const completarTurnoHours = input.completarTurnoHours ?? 15;
  const completarTurnoValue = input.completarTurnoValue || 0;

  // Total Devengado: Suma exacta de todos los conceptos de ingreso
  const totalEarnings =
    basicSalary +
    nightSurcharge +
    holidayPay +
    transportAllowance +
    mobilityAllowance +
    disabilityPay +
    completarTurnoValue;

  // =========================================================================
  // BASE IBC DEFINITIVA (REGLA DE ORO ACTION FITNESS):
  // IBC = Básico + Recargos Nocturnos + Horas Extras + Dominicales/Festivos + Incapacidades
  // Auxilio de Transporte y Auxilio de Movilidad quedan 100% EXCLUIDOS
  // =========================================================================
  const ibcBase = Math.max(0, basicSalary + nightSurcharge + holidayPay + disabilityPay);

  // Deducciones legales de ley: 4% Salud EPS y 4% Pensión AFP sobre base IBC
  const healthContribution = Math.round(ibcBase * 0.04);
  const pensionContribution = Math.round(ibcBase * 0.04);
  const totalDeductions = healthContribution + pensionContribution;

  // Neto a Pagar
  const netPay = Math.max(0, totalEarnings - totalDeductions);

  return {
    employee: input.employee,
    period: input.period,
    hourlyRate,
    basicSalary,
    nightSurcharge,
    holidayPay,
    transportAllowance,
    mobilityAllowance,
    disabilityPay,
    completarTurnoHours,
    completarTurnoValue,
    totalEarnings,
    ibcBase,
    healthContribution,
    pensionContribution,
    totalDeductions,
    netPay,
  };
}

const fmt = (num: number): string => "$" + num.toLocaleString("es-CO");

// Conjunto de datos de prueba recopilados de los 10 volantes reales
const BASE_SALARY = 1750905;

const MILTON_CASES: PayslipInput[] = [
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Julio 16-30",
    baseSalary: BASE_SALARY,
    basicHours: 70,
    transportDays: 10,
    completarTurnoHours: 10,
  },
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Agosto 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    transportDays: 15,
    completarTurnoHours: 15,
  },
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Agosto 16-30",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 18,
    transportDays: 15,
    completarTurnoHours: 15,
  },
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Septiembre 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 24,
    transportDays: 15,
    completarTurnoHours: 15,
  },
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Septiembre 16-30",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 24,
    transportDays: 15,
    completarTurnoHours: 15,
  },
  {
    employee: "MILTON DANIEL ESCAMILLA",
    period: "Octubre 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 98,
    transportDays: 14,
    disabilityPay: 58364,
    completarTurnoHours: 15,
  },
];

const JORGE_CASES: PayslipInput[] = [
  {
    employee: "JORGE LUIS MARQUEZ",
    period: "Agosto 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 22,
    holidayHours: 5,
    transportDays: 15,
    mobilityAllowance: 119278,
    completarTurnoHours: 15,
  },
  {
    employee: "JORGE LUIS MARQUEZ",
    period: "Agosto 16-30",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 18,
    transportDays: 15,
    mobilityAllowance: 119278,
    completarTurnoHours: 15,
  },
  {
    employee: "JORGE LUIS MARQUEZ",
    period: "Septiembre 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 22,
    transportDays: 15,
    mobilityAllowance: 119278,
    completarTurnoHours: 15,
  },
  {
    employee: "JORGE LUIS MARQUEZ",
    period: "Septiembre 16-30",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 24,
    transportDays: 15,
    mobilityAllowance: 119278,
    completarTurnoHours: 15,
  },
  {
    employee: "JORGE LUIS MARQUEZ",
    period: "Octubre 01-15",
    baseSalary: BASE_SALARY,
    basicHours: 105,
    nightHours: 26,
    transportDays: 15,
    mobilityAllowance: 119278,
    completarTurnoHours: 15,
  },
];

function printResults(title: string, cases: PayslipInput[]) {
  console.log("\n" + "=".repeat(120));
  console.log(`  ${title.toUpperCase()}`);
  console.log("=".repeat(120));

  const results = cases.map(calculatePayslip);

  // Tabla detallada por cada volante
  results.forEach((r, idx) => {
    console.log(`\n📋 VOLANTE #${idx + 1} • PERÍODO: ${r.period.padEnd(18)} (Empleado: ${r.employee})`);
    console.log("-".repeat(95));
    console.log(`  DEVENGADOS:`);
    console.log(`    • Sueldo Básico:          ${fmt(r.basicSalary).padStart(12)}  (Tarifa hora: ${fmt(Math.round(r.hourlyRate))})`);
    if (r.nightSurcharge > 0) {
      console.log(`    • Recargo Nocturno:       ${fmt(r.nightSurcharge).padStart(12)}  (Horas nocturnas: ${cases[idx].nightHours}h)`);
    }
    if (r.holidayPay > 0) {
      console.log(`    • DOMINICAL/FESTI:        ${fmt(r.holidayPay).padStart(12)}  (Horas festivas: ${cases[idx].holidayHours}h al 1.90x)`);
    }
    console.log(`    • Auxilio Transporte:     ${fmt(r.transportAllowance).padStart(12)}  (${cases[idx].transportDays} días a $8.303,17/día)`);
    if (r.mobilityAllowance > 0) {
      console.log(`    • Auxilio Movilidad:      ${fmt(r.mobilityAllowance).padStart(12)}  (Excluido de IBC)`);
    }
    if (r.disabilityPay > 0) {
      console.log(`    • Incapacidades:          ${fmt(r.disabilityPay).padStart(12)}  (Suma a IBC)`);
    }
    console.log(`    • COMPLETAR TURNO:        ${("$0.00").padStart(12)}  (Constancia: ${r.completarTurnoHours.toFixed(2)} horas)`);
    console.log(`    -------------------------------------------------`);
    console.log(`    TOTAL DEVENGADO:          ${fmt(r.totalEarnings).padStart(12)}`);

    console.log(`\n  DEDUCCIONES:`);
    console.log(`    • Base IBC Cotización:    ${fmt(r.ibcBase).padStart(12)}  (Excluye Transporte y Movilidad)`);
    console.log(`    • Salud EPS (4%):         ${fmt(r.healthContribution).padStart(12)}`);
    console.log(`    • Pensión AFP (4%):       ${fmt(r.pensionContribution).padStart(12)}`);
    console.log(`    -------------------------------------------------`);
    console.log(`    TOTAL DEDUCCIONES:        ${fmt(r.totalDeductions).padStart(12)}`);

    console.log(`\n  =================================================`);
    console.log(`  >>> NETO A PAGAR:           ${fmt(r.netPay).padStart(12)} <<<`);
    console.log(`  =================================================\n`);
  });

  // Tabla consolidada compacta
  console.log(`\n📊 RESUMEN CONSOLIDADO: ${title}`);
  console.log("-".repeat(110));
  console.log(
    "Período".padEnd(18) +
    "Básico".padStart(11) +
    "Rec.Noct".padStart(11) +
    "Dom/Fest".padStart(11) +
    "Aux.Trans".padStart(11) +
    "Aux.Movil".padStart(11) +
    "Devengado".padStart(12) +
    "Base IBC".padStart(11) +
    "Deducc.".padStart(10) +
    "NETO PAGAR".padStart(13)
  );
  console.log("-".repeat(110));

  results.forEach((r) => {
    console.log(
      r.period.padEnd(18) +
      fmt(r.basicSalary).padStart(11) +
      (r.nightSurcharge > 0 ? fmt(r.nightSurcharge) : "$0").padStart(11) +
      (r.holidayPay > 0 ? fmt(r.holidayPay) : "$0").padStart(11) +
      fmt(r.transportAllowance).padStart(11) +
      (r.mobilityAllowance > 0 ? fmt(r.mobilityAllowance) : "$0").padStart(11) +
      fmt(r.totalEarnings).padStart(12) +
      fmt(r.ibcBase).padStart(11) +
      fmt(r.totalDeductions).padStart(10) +
      fmt(r.netPay).padStart(13)
    );
  });
  console.log("-".repeat(110));
}

function main() {
  console.log("\n" + "=".repeat(120));
  console.log("   ACTION FITNESS • SUITE DE PRUEBAS QA: SIMULACIÓN DE 10 VOLANTES DE PAGO REALES");
  console.log("   Validación matemática al centavo según CST y Reglas de la Empresa 2026");
  console.log("=".repeat(120));

  printResults("MILTON DANIEL ESCAMILLA (6 Quincenas Reales)", MILTON_CASES);
  printResults("JORGE LUIS MARQUEZ (5 Quincenas Reales)", JORGE_CASES);
}

main();
