import { describe, it, expect } from "vitest";
import {
  calculateHourlyRate,
  calculateNightSurcharge,
  calculateHolidayPay,
  calculateTransportAllowance,
  splitDayAndNightMinutes,
  calculateShiftWithTimes,
  calculateShiftPayment,
  calculateDetailedShiftHours,
} from "../calculations";
import {
  PAYROLL_CONSTANTS,
  SMMLV_2026,
  isColombianHolidayOrSunday,
  isNextDayHolidayOrSunday,
  isPartidoAllowedOnDate,
  getShiftScheduleForDate,
  getColombianHolidays,
} from "../constants";

interface PayslipInput {
  employee: string;
  period: string;
  baseSalary: number;
  basicHours: number;
  nightHours?: number;
  holidayHours?: number;
  transportDays: number;
  mobilityAllowance?: number;
  disabilityPay?: number;
  completarTurnoHours?: number;
  completarTurnoValue?: number;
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
 * Motor de liquidación fiel para comprobantes de pago de Action Fitness
 * (migrado de test_all_payslips.ts para suite de pruebas de QA automatizada)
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

  // Base IBC: Básico + Recargos Nocturnos + Horas Extras + Dominicales/Festivos + Incapacidades
  const ibcBase = Math.max(0, basicSalary + nightSurcharge + holidayPay + disabilityPay);

  // Deducciones legales: 4% Salud EPS y 4% Pensión AFP sobre base IBC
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

describe("Motor Matemático de Nómina y Horas Extras (Colombia 2026)", () => {
  const BASE_SALARY = 1750905;

  describe("Cálculo de Valor Hora Ordinaria", () => {
    it("debe calcular el valor hora con el divisor legal de 210 horas redondeado a 4 decimales (8337.6429)", () => {
      const rate = calculateHourlyRate(BASE_SALARY);
      // 1750905 / 210 = 8337.642857142857 -> redondeo contable a 4 decimales = 8337.6429
      expect(rate).toBe(8337.6429);
    });

    it("debe retornar 0 para salarios menores o iguales a 0", () => {
      expect(calculateHourlyRate(0)).toBe(0);
      expect(calculateHourlyRate(-5000)).toBe(0);
    });
  });

  describe("Ajuste de los $32 pesos y Recargo Nocturno Ordinario (35%)", () => {
    it("debe calcular exactamente $58,364 COP para 20 horas nocturnas (desprendible Milton Nov 01-15)", () => {
      // 20 * 8337.6429 * 0.35 = 58363.5003 -> Math.round = 58364
      expect(calculateNightSurcharge(BASE_SALARY, 20)).toBe(58364);
    });

    it("debe calcular exactamente $75,873 COP para 26 horas nocturnas sin redondeos intermedios", () => {
      // Cálculo: 26 * 8337.6429 * 0.35 = 75872.55039 -> Math.round = 75873
      const surchargeWithSalary = calculateNightSurcharge(BASE_SALARY, 26);
      expect(surchargeWithSalary).toBe(75873);

      // Usando valor por defecto SMMLV 2026
      const surchargeDefault = calculateNightSurcharge(26);
      expect(surchargeDefault).toBe(75873);
    });

    it("debe liquidar los valores exactos para otras cantidades de horas nocturnas", () => {
      expect(calculateNightSurcharge(BASE_SALARY, 18)).toBe(52527);
      expect(calculateNightSurcharge(BASE_SALARY, 22)).toBe(64200);
      expect(calculateNightSurcharge(BASE_SALARY, 24)).toBe(70036);
    });

    it("debe retornar 0 para 0 horas nocturnas", () => {
      expect(calculateNightSurcharge(BASE_SALARY, 0)).toBe(0);
    });
  });

  describe("Recargo Dominical y Festivo (1.90x)", () => {
    it("debe calcular el recargo festivo exacto con multiplicador 1.90x", () => {
      // 5 * (1750905 / 210) * 1.90 = 79207.607... -> 79208
      expect(calculateHolidayPay(BASE_SALARY, 5)).toBe(79208);
    });
  });

  describe("Auxilio de Transporte Proporcional", () => {
    it("debe liquidar auxilio de transporte para salarios <= 2 SMMLV", () => {
      const res15 = calculateTransportAllowance(BASE_SALARY, 15);
      expect(res15.entitled).toBe(true);
      expect(res15.proportionalAllowance).toBe(124548);

      const res10 = calculateTransportAllowance(BASE_SALARY, 10);
      expect(res10.proportionalAllowance).toBe(83032);
    });

    it("debe rechazar auxilio de transporte si el salario supera 2 SMMLV", () => {
      const res = calculateTransportAllowance(4000000, 15);
      expect(res.entitled).toBe(false);
      expect(res.proportionalAllowance).toBe(0);
    });
  });

  describe("Segmentación de Franjas Diurna y Nocturna (CST Art. 160)", () => {
    it("debe clasificar correctamente el turno AM (05:00 a 13:00): 1h nocturna + 7h diurnas", () => {
      const split = splitDayAndNightMinutes("05:00", "13:00");
      expect(split.nightMinutes).toBe(60); // 05:00 a 06:00
      expect(split.dayMinutes).toBe(420);  // 06:00 a 13:00
      expect(split.totalMinutes).toBe(480);
    });

    it("debe clasificar correctamente el turno PM (13:00 a 21:00): 6h diurnas + 2h nocturnas sin horas extras", () => {
      const split = splitDayAndNightMinutes("13:00", "21:00");
      expect(split.dayMinutes).toBe(360);  // 13:00 a 19:00 (6 horas)
      expect(split.nightMinutes).toBe(120); // 19:00 a 21:00 (2 horas)
      expect(split.totalMinutes).toBe(480);

      const detailed = calculateDetailedShiftHours("13:00", "21:00", null, null, false);
      const withTimes = calculateShiftWithTimes(1750905, "13:00", "21:00", null, null, false);

      expect(detailed.totalHours).toBe(8);
      expect(detailed.regularHours).toBe(6); // 6 Horas Diurnas Ordinarias (HOD)
      expect(detailed.nightSurchargeHours).toBe(2); // 2 Horas Nocturnas Ordinarias con Recargo (RN)
      expect(detailed.extraDayHours).toBe(0); // 0 Horas Extras Diurnas (0 HED)
      expect(detailed.extraNightHours).toBe(0); // 0 Horas Extras Nocturnas (0 HEN)

      expect(withTimes.hoursWorked).toBe(8);
      expect(withTimes.regularDayHours).toBe(6);
      expect(withTimes.regularNightHours).toBe(2);
      expect(withTimes.overtimeHours).toBe(0);
    });

    it("debe normalizar cadenas en formato 12 horas (ej. '1:00 PM' a '9:00 PM')", () => {
      const detailed = calculateDetailedShiftHours("1:00 PM", "9:00 PM", null, null, false);
      expect(detailed.totalHours).toBe(8);
      expect(detailed.regularHours).toBe(6); // 6 HOD
      expect(detailed.nightSurchargeHours).toBe(2); // 2 RN
      expect(detailed.extraDayHours).toBe(0); // 0 HED
      expect(detailed.extraNightHours).toBe(0); // 0 HEN
    });

    it("Límite estricto de 8 horas: 480 min NO genera extras, solo a partir del minuto 481", () => {
      // 480 minutos exactos (8h 0m): Cero extras
      const exact8h = calculateDetailedShiftHours("13:00", "21:00", null, null, false);
      expect(exact8h.extraDayHours).toBe(0);
      expect(exact8h.extraNightHours).toBe(0);

      // 481 minutos (8h 1m: 13:00 a 21:01): 1 minuto de extra nocturna
      const overtime8h1m = calculateDetailedShiftHours("13:00", "21:01", null, null, false);
      expect(overtime8h1m.regularHours).toBe(6); // 6 HOD
      expect(overtime8h1m.nightSurchargeHours).toBe(2); // 2 RN
      expect(overtime8h1m.extraNightHours).toBe(0.02); // 1 min extra nocturna = 0.02h
      expect(overtime8h1m.extraDayHours).toBe(0);

      // 540 minutos (9 horas: 13:00 a 22:00): 6 HOD, 2 RN, 0 HED, 1 HEN
      const overtime9h = calculateDetailedShiftHours("13:00", "22:00", null, null, false);
      expect(overtime9h.regularHours).toBe(6);
      expect(overtime9h.nightSurchargeHours).toBe(2);
      expect(overtime9h.extraDayHours).toBe(0);
      expect(overtime9h.extraNightHours).toBe(1);

      // Turno mañana con extra: 05:00 a 14:00 (9 horas): 7 HOD, 1 RN, 1 HED, 0 HEN
      const morning9h = calculateDetailedShiftHours("05:00", "14:00", null, null, false);
      expect(morning9h.regularHours).toBe(7); // 06:00 a 13:00
      expect(morning9h.nightSurchargeHours).toBe(1); // 05:00 a 06:00
      expect(morning9h.extraDayHours).toBe(1); // 13:00 a 14:00 (HED)
      expect(morning9h.extraNightHours).toBe(0);
    });
  });

  describe("Reglas Operativas de Turnos Action Fitness", () => {
    it("debe permitir turno PARTIDO de lunes a viernes y bloquearlo en fin de semana", () => {
      // 2026-10-05 es Lunes
      expect(isPartidoAllowedOnDate("2026-10-05").allowed).toBe(true);
      // 2026-10-10 es Sábado
      expect(isPartidoAllowedOnDate("2026-10-10").allowed).toBe(false);
      // 2026-10-11 es Domingo
      expect(isPartidoAllowedOnDate("2026-10-11").allowed).toBe(false);
    });

    it("debe aplicar horario único AM (07:00 a 13:00) en fines de semana para coaches", () => {
      const schedule = getShiftScheduleForDate("AM", "2026-10-10"); // Sábado
      expect(schedule.startTime1).toBe("07:00");
      expect(schedule.endTime1).toBe("13:00");
      expect(schedule.totalHours).toBe(6.0);
    });

    it("debe calcular festivos dinámicamente para 2027 y 2028 sin límite de año", () => {
      const holidays2027 = getColombianHolidays(2027);
      expect(holidays2027.length).toBeGreaterThanOrEqual(17);

      // Año Nuevo 2027
      const anoNuevo2027 = isColombianHolidayOrSunday("2027-01-01");
      expect(anoNuevo2027.isHoliday).toBe(true);
      expect(anoNuevo2027.holidayName).toContain("Año Nuevo");

      // Viernes Santo 2027 (Pascua 2027 es 28 de marzo -> Viernes Santo es 26 de marzo)
      const viernesSanto2027 = isColombianHolidayOrSunday("2027-03-26");
      expect(viernesSanto2027.isHoliday).toBe(true);
      expect(viernesSanto2027.holidayName).toContain("Viernes Santo");

      // Festivo en 2028 (2028-01-01)
      const anoNuevo2028 = isColombianHolidayOrSunday("2028-01-01");
      expect(anoNuevo2028.isHoliday).toBe(true);
    });

    it("debe liquidar correctamente el cruce de medianoche cuando el día siguiente es festivo (ej. 31 Dic 22:00 a 1 Ene 06:00)", () => {
      // 31 Dic no es festivo, pero 1 Ene sí es festivo (Año Nuevo)
      const isNextHoliday = isNextDayHolidayOrSunday("2026-12-31");
      expect(isNextHoliday).toBe(true);

      const detailed = calculateDetailedShiftHours("22:00", "06:00", null, null, false, true);
      // 22:00 a 24:00 (2 horas) en día ordinario -> Nocturno Ordinario (RN)
      expect(detailed.nightSurchargeHours).toBe(2);
      // 00:00 a 06:00 (6 horas) en día festivo -> Nocturno Festivo (RNF)
      expect(detailed.holidayNightHours).toBe(6);
      expect(detailed.totalHours).toBe(8);
      expect(detailed.extraNightHours).toBe(0);

      // Verificación de pago con salario mínimo ($1.750.905 / 210 = ~8.337,64 COP/h)
      const baseSalary = 1750905;
      const hourlyRate = calculateHourlyRate(baseSalary);
      const shiftCalc = calculateShiftWithTimes(baseSalary, "22:00", "06:00", null, null, false, true);
      
      // 2h con recargo ordinario (1.35x) y 6h con recargo festivo (2.25x = 1.90 + 0.35)
      const expectedPayment = Math.round((2 * hourlyRate * 1.35) + (6 * hourlyRate * 2.25));
      expect(shiftCalc.totalPayment).toBe(expectedPayment);
    });

    it("debe liquidar correctamente el cruce de medianoche cuando el día inicial es festivo (ej. Domingo 22:00 a Lunes 06:00)", () => {
      // Domingo es festivo, Lunes es día ordinario (false)
      const detailed = calculateDetailedShiftHours("22:00", "06:00", null, null, true, false);
      // 22:00 a 24:00 (2 horas) en domingo -> Nocturno Festivo (RNF)
      expect(detailed.holidayNightHours).toBe(2);
      // 00:00 a 06:00 (6 horas) en lunes ordinario -> Nocturno Ordinario (RN)
      expect(detailed.nightSurchargeHours).toBe(6);
      expect(detailed.totalHours).toBe(8);
    });
  });
});

describe("Suite QA de Simulación: 11 Volantes Reales de Nómina Action Fitness", () => {
  const BASE_SALARY = 1750905;

  describe("Casos Reales de Milton Daniel Escamilla (6 Quincenas)", () => {
    it("Volante 1: Julio 16-30 (70h ordinarias, 10 días transporte)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Julio 16-30",
        baseSalary: BASE_SALARY,
        basicHours: 70,
        transportDays: 10,
        completarTurnoHours: 10,
      });

      expect(res.basicSalary).toBe(583635);
      expect(res.nightSurcharge).toBe(0);
      expect(res.transportAllowance).toBe(83032);
      expect(res.totalEarnings).toBe(666667);
      expect(res.ibcBase).toBe(583635);
      expect(res.healthContribution).toBe(23345);
      expect(res.pensionContribution).toBe(23345);
      expect(res.totalDeductions).toBe(46690);
      expect(res.netPay).toBe(619977);
    });

    it("Volante 2: Agosto 01-15 (105h ordinarias, 15 días transporte)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Agosto 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        transportDays: 15,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(0);
      expect(res.transportAllowance).toBe(124548);
      expect(res.totalEarnings).toBe(1000001);
      expect(res.ibcBase).toBe(875453);
      expect(res.healthContribution).toBe(35018);
      expect(res.pensionContribution).toBe(35018);
      expect(res.totalDeductions).toBe(70036);
      expect(res.netPay).toBe(929965);
    });

    it("Volante 3: Agosto 16-30 (105h ordinarias, 18h recargo nocturno)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Agosto 16-30",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 18,
        transportDays: 15,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(52527);
      expect(res.transportAllowance).toBe(124548);
      expect(res.totalEarnings).toBe(1052528);
      expect(res.ibcBase).toBe(927980);
      expect(res.healthContribution).toBe(37119);
      expect(res.pensionContribution).toBe(37119);
      expect(res.totalDeductions).toBe(74238);
      expect(res.netPay).toBe(978290);
    });

    it("Volante 4: Septiembre 01-15 (105h ordinarias, 24h recargo nocturno)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Septiembre 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 24,
        transportDays: 15,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(70036);
      expect(res.transportAllowance).toBe(124548);
      expect(res.totalEarnings).toBe(1070037);
      expect(res.ibcBase).toBe(945489);
      expect(res.healthContribution).toBe(37820);
      expect(res.pensionContribution).toBe(37820);
      expect(res.totalDeductions).toBe(75640);
      expect(res.netPay).toBe(994397);
    });

    it("Volante 5: Septiembre 16-30 (105h ordinarias, 24h recargo nocturno)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Septiembre 16-30",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 24,
        transportDays: 15,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(70036);
      expect(res.transportAllowance).toBe(124548);
      expect(res.totalEarnings).toBe(1070037);
      expect(res.ibcBase).toBe(945489);
      expect(res.healthContribution).toBe(37820);
      expect(res.pensionContribution).toBe(37820);
      expect(res.totalDeductions).toBe(75640);
      expect(res.netPay).toBe(994397);
    });

    it("Volante 6: Octubre 01-15 (98h ordinarias, 14 días transporte, incapacidad $58,364)", () => {
      const res = calculatePayslip({
        employee: "MILTON DANIEL ESCAMILLA",
        period: "Octubre 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 98,
        transportDays: 14,
        disabilityPay: 58364,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(817089);
      expect(res.nightSurcharge).toBe(0);
      expect(res.disabilityPay).toBe(58364);
      expect(res.transportAllowance).toBe(116244);
      expect(res.totalEarnings).toBe(991697);
      expect(res.ibcBase).toBe(875453);
      expect(res.healthContribution).toBe(35018);
      expect(res.pensionContribution).toBe(35018);
      expect(res.totalDeductions).toBe(70036);
      expect(res.netPay).toBe(921661);
    });
  });

  describe("Casos Reales de Jorge Luis Márquez (5 Quincenas)", () => {
    it("Volante 7: Agosto 01-15 (105h, 22h nocturnas, 5h dominical 1.90x, movilidad $119,278)", () => {
      const res = calculatePayslip({
        employee: "JORGE LUIS MARQUEZ",
        period: "Agosto 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 22,
        holidayHours: 5,
        transportDays: 15,
        mobilityAllowance: 119278,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(64200);
      expect(res.holidayPay).toBe(79208);
      expect(res.transportAllowance).toBe(124548);
      expect(res.mobilityAllowance).toBe(119278);
      expect(res.totalEarnings).toBe(1262687);
      expect(res.ibcBase).toBe(1018861);
      expect(res.healthContribution).toBe(40754);
      expect(res.pensionContribution).toBe(40754);
      expect(res.totalDeductions).toBe(81508);
      expect(res.netPay).toBe(1181179);
    });

    it("Volante 8: Agosto 16-30 (105h, 18h nocturnas, movilidad $119,278)", () => {
      const res = calculatePayslip({
        employee: "JORGE LUIS MARQUEZ",
        period: "Agosto 16-30",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 18,
        transportDays: 15,
        mobilityAllowance: 119278,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(52527);
      expect(res.transportAllowance).toBe(124548);
      expect(res.mobilityAllowance).toBe(119278);
      expect(res.totalEarnings).toBe(1171806);
      expect(res.ibcBase).toBe(927980);
      expect(res.healthContribution).toBe(37119);
      expect(res.pensionContribution).toBe(37119);
      expect(res.totalDeductions).toBe(74238);
      expect(res.netPay).toBe(1097568);
    });

    it("Volante 9: Septiembre 01-15 (105h, 22h nocturnas, movilidad $119,278)", () => {
      const res = calculatePayslip({
        employee: "JORGE LUIS MARQUEZ",
        period: "Septiembre 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 22,
        transportDays: 15,
        mobilityAllowance: 119278,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(64200);
      expect(res.transportAllowance).toBe(124548);
      expect(res.mobilityAllowance).toBe(119278);
      expect(res.totalEarnings).toBe(1183479);
      expect(res.ibcBase).toBe(939653);
      expect(res.healthContribution).toBe(37586);
      expect(res.pensionContribution).toBe(37586);
      expect(res.totalDeductions).toBe(75172);
      expect(res.netPay).toBe(1108307);
    });

    it("Volante 10: Septiembre 16-30 (105h, 24h nocturnas, movilidad $119,278)", () => {
      const res = calculatePayslip({
        employee: "JORGE LUIS MARQUEZ",
        period: "Septiembre 16-30",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 24,
        transportDays: 15,
        mobilityAllowance: 119278,
        completarTurnoHours: 15,
      });

      expect(res.basicSalary).toBe(875453);
      expect(res.nightSurcharge).toBe(70036);
      expect(res.transportAllowance).toBe(124548);
      expect(res.mobilityAllowance).toBe(119278);
      expect(res.totalEarnings).toBe(1189315);
      expect(res.ibcBase).toBe(945489);
      expect(res.healthContribution).toBe(37820);
      expect(res.pensionContribution).toBe(37820);
      expect(res.totalDeductions).toBe(75640);
      expect(res.netPay).toBe(1113675);
    });

    it("Volante 11: Octubre 01-15 (105h, 26h nocturnas = $75,873 exactos, movilidad $119,278)", () => {
      const res = calculatePayslip({
        employee: "JORGE LUIS MARQUEZ",
        period: "Octubre 01-15",
        baseSalary: BASE_SALARY,
        basicHours: 105,
        nightHours: 26,
        transportDays: 15,
        mobilityAllowance: 119278,
        completarTurnoHours: 15,
      });

      // Verificación directa del ajuste de los $32 pesos
      expect(res.nightSurcharge).toBe(75873);
      expect(res.basicSalary).toBe(875453);
      expect(res.transportAllowance).toBe(124548);
      expect(res.mobilityAllowance).toBe(119278);
      expect(res.totalEarnings).toBe(1195152);
      expect(res.ibcBase).toBe(951326);
      expect(res.healthContribution).toBe(38053);
      expect(res.pensionContribution).toBe(38053);
      expect(res.totalDeductions).toBe(76106);
      expect(res.netPay).toBe(1119046);
    });
  });
});
