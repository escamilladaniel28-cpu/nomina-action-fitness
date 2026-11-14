import {
  PAYROLL_CONSTANTS,
  EXACT_SHIFTS,
  ShiftTypeValue,
} from "./constants";

export interface ShiftCalculationResult {
  hourlyRate: number;
  totalMinutes: number;
  hoursWorked: number; // en decimal (ej. 7.42)
  formattedDuration: string; // ej. "7h 25m"
  regularHours: number; // total horas ordinarias (≤ 8h)
  regularDayHours: number; // horas ordinarias diurnas (06:00 a 19:00)
  regularNightHours: number; // horas ordinarias con recargo nocturno (19:00 a 06:00)
  overtimeHours: number; // horas extras (> 8h)
  isHoliday: boolean;
  multiplierUsed: number;
  regularPayment: number;
  regularDayPayment: number;
  regularNightPayment: number;
  overtimePayment: number;
  totalPayment: number;
}

/**
 * Normaliza cualquier formato de hora (24h o 12h con AM/PM) a formato estándar militar "HH:mm".
 * Admite formatos como: "13:00", "1:00 PM", "01:00 PM", "9:00 PM", "9:00pm", "5:00 AM", etc.
 */
export function normalizeTimeString(timeStr?: string | null): string {
  if (!timeStr) return "";
  const trimmed = timeStr.trim();
  const upper = trimmed.toUpperCase();

  // Si contiene AM o PM (ej. "1:00 PM", "9:00 PM", "1:00PM", "01:00 PM", "5:00 AM")
  if (upper.includes("PM") || upper.includes("AM")) {
    const isPM = upper.includes("PM");
    const clean = upper.replace(/[A-Z\s]/g, "");
    const parts = clean.split(":");
    if (parts.length >= 2) {
      let h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (!isNaN(h) && !isNaN(m)) {
        if (isPM && h < 12) h += 12;
        if (!isPM && h === 12) h = 0;
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      }
    }
  }

  // Formato estándar HH:mm
  const parts = trimmed.split(":");
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
  }

  return trimmed;
}

/**
 * Desglosa los minutos de un intervalo [startTime, endTime] en minutos diurnos y nocturnos.
 * Conforme a la legislación colombiana (Ley 2101 / CST Art. 160):
 * - Horario nocturno: 19:00 (1140 min) a 06:00 (360 min del día siguiente).
 * - Horario diurno: 06:00 (360 min) a 19:00 (1140 min).
 */
export function splitDayAndNightMinutes(
  startTime: string,
  endTime: string
): { dayMinutes: number; nightMinutes: number; totalMinutes: number } {
  const s = normalizeTimeString(startTime);
  const e = normalizeTimeString(endTime);

  if (!s || !e) {
    return { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };
  }

  const [h1, m1] = s.split(":").map(Number);
  const [h2, m2] = e.split(":").map(Number);

  if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) {
    return { dayMinutes: 0, nightMinutes: 0, totalMinutes: 0 };
  }

  let startMin = h1 * 60 + m1;
  let endMin = h2 * 60 + m2;

  if (endMin < startMin) {
    endMin += 24 * 60; // cruce de medianoche
  }

  let dayMinutes = 0;
  let nightMinutes = 0;

  const nightStart = PAYROLL_CONSTANTS.NIGHT_SHIFT_START_MINUTES; // 1140 (19:00)
  const nightEnd = PAYROLL_CONSTANTS.NIGHT_SHIFT_END_MINUTES;     // 360 (06:00)

  for (let i = startMin; i < endMin; i++) {
    const minOfDay = i % (24 * 60);
    // Nocturno: desde las 19:00 (1140) o antes de las 06:00 (360)
    if (minOfDay >= nightStart || minOfDay < nightEnd) {
      nightMinutes++;
    } else {
      dayMinutes++;
    }
  }

  return {
    dayMinutes,
    nightMinutes,
    totalMinutes: dayMinutes + nightMinutes,
  };
}

/**
 * Calcula los minutos transcurridos entre dos horas "HH:mm".
 */
export function calculateMinutesBetween(startTime: string, endTime: string): number {
  if (!startTime || !endTime) return 0;
  const [h1, m1] = startTime.split(":").map(Number);
  const [h2, m2] = endTime.split(":").map(Number);

  if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return 0;

  let startMin = h1 * 60 + m1;
  let endMin = h2 * 60 + m2;

  if (endMin < startMin) {
    endMin += 24 * 60; // cruce de medianoche si aplicara
  }

  return Math.max(0, endMin - startMin);
}

/**
 * Formatea minutos a formato legible "Xh Ym"
 */
export function formatMinutesToHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (m === 0) return `${h} horas`;
  return `${h}h ${m}m`;
}

/**
 * Calcula el valor de la hora ordinaria a partir del salario base mensual (divisor 210 hrs para 2026).
 * Aplica redondeo previo del valor de la hora a 4 decimales (ej. $1.750.905 / 210 = 8337.6429)
 * para alinear centavos exactamente con el sistema contable de la empresa en recargos y horas extras.
 */
export function calculateHourlyRate(baseSalary: number): number {
  if (baseSalary <= 0) return 0;
  const raw = baseSalary / PAYROLL_CONSTANTS.MONTHLY_HOURS_DIVISOR;
  return Math.round(raw * 10000) / 10000;
}

/**
 * Calcula el valor del Recargo Nocturno Ordinario (35% CST Art. 168):
 * Aplica el valor hora con 4 decimales: (nightHours * calculateHourlyRate(baseSalary) * 0.35)
 * Redondeo final al entero más cercano en pesos COP.
 * 
 * NOTA DE CALIBRACIÓN:
 * Con SMMLV 2026 ($1.750.905), valor hora a 4 decimales = 8337.6429:
 * - 20 horas nocturnas: 20 * 8337.6429 * 0.35 = 58363.5003 -> $58.364 COP (alineado con recibo real)
 * - 26 horas nocturnas: 26 * 8337.6429 * 0.35 = 75872.55039 -> $75.873 COP
 * 
 * Admite firma flexible: calculateNightSurcharge(baseSalary, nightHours) o calculateNightSurcharge(nightHours)
 */
export function calculateNightSurcharge(
  arg1: number,
  arg2?: number
): number {
  let baseSalary: number;
  let nightHours: number;

  if (arg2 !== undefined) {
    baseSalary = arg1;
    nightHours = arg2;
  } else {
    // Si se pasa un solo argumento, se asume nightHours y se toma el salario mínimo 2026 como base
    baseSalary = PAYROLL_CONSTANTS.MINIMUM_WAGE_2026;
    nightHours = arg1;
  }

  if (baseSalary <= 0 || nightHours <= 0) return 0;
  const hourlyRate = calculateHourlyRate(baseSalary);
  const exact = nightHours * hourlyRate * PAYROLL_CONSTANTS.NIGHT_SURCHARGE_RATE;
  return Math.round(exact);
}

/**
 * Calcula el valor del trabajo en Dominical o Festivo (factor 1.90x legal Action Fitness / CST Art. 179):
 * Aplica el valor hora con 4 decimales: (holidayHours * calculateHourlyRate(baseSalary) * 1.90)
 * Redondeo final al entero más cercano en pesos COP.
 */
export function calculateHolidayPay(baseSalary: number, holidayHours: number): number {
  if (baseSalary <= 0 || holidayHours <= 0) return 0;
  const hourlyRate = calculateHourlyRate(baseSalary);
  const exact = holidayHours * hourlyRate * PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER;
  return Math.round(exact);
}

/**
 * Motor de cálculo con tiempos reales de turno:
 * - Calcula minutos exactos de Bloque 1 + Bloque 2 opcional
 * - Desglosa minutos diurnos (06:00 a 19:00) y nocturnos (19:00 a 06:00)
 * - Turno PM (13:00 a 21:00): 6h ordinarias diurnas y 2h de Recargo Nocturno Ordinario (1.35x)
 * - Determina horas ordinarias y extras (superiores a 8h)
 * - Aplica recargo nocturno ordinario (35%), festivo (1.90x) y horas extras
 */
export function calculateShiftWithTimes(
  baseSalary: number,
  startTime1: string,
  endTime1: string,
  startTime2?: string | null,
  endTime2?: string | null,
  isHoliday: boolean = false,
  isNextDayHoliday: boolean = false
): ShiftCalculationResult {
  const hourlyRate = calculateHourlyRate(baseSalary);
  const s1 = normalizeTimeString(startTime1);
  const e1 = normalizeTimeString(endTime1);
  const s2 = startTime2 ? normalizeTimeString(startTime2) : null;
  const e2 = endTime2 ? normalizeTimeString(endTime2) : null;

  if (
    !s1 ||
    !e1 ||
    (s1 === "00:00" && e1 === "00:00" && (!s2 || s2 === "00:00"))
  ) {
    return {
      hourlyRate: Math.round(hourlyRate * 100) / 100,
      totalMinutes: 0,
      hoursWorked: 0,
      formattedDuration: "0 horas",
      regularHours: 0,
      regularDayHours: 0,
      regularNightHours: 0,
      overtimeHours: 0,
      isHoliday,
      multiplierUsed: 0,
      regularPayment: 0,
      regularDayPayment: 0,
      regularNightPayment: 0,
      overtimePayment: 0,
      totalPayment: 0,
    };
  }

  // Jornada ordinaria legal estándar: 8 horas completas (480 minutos)
  const standardMinutes = PAYROLL_CONSTANTS.STANDARD_SHIFT_HOURS * 60; // 480 min

  let regDayRegularMinutes = 0;
  let regDayHolidayMinutes = 0;
  let regNightRegularMinutes = 0;
  let regNightHolidayMinutes = 0;
  let otRegularMinutes = 0;
  let otHolidayMinutes = 0;
  let minuteCount = 0;

  const processInterval = (startStr: string, endStr: string) => {
    const [h1, m1] = startStr.split(":").map(Number);
    const [h2, m2] = endStr.split(":").map(Number);
    if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return;

    let startMin = h1 * 60 + m1;
    let endMin = h2 * 60 + m2;
    if (endMin < startMin) endMin += 24 * 60; // cruce de medianoche

    const nightStart = PAYROLL_CONSTANTS.NIGHT_SHIFT_START_MINUTES; // 1140 (19:00)
    const nightEnd = PAYROLL_CONSTANTS.NIGHT_SHIFT_END_MINUTES;     // 360 (06:00)

    for (let i = startMin; i < endMin; i++) {
      const minOfDay = i % (24 * 60);
      const isNight = minOfDay >= nightStart || minOfDay < nightEnd;
      const isMinuteNextDay = i >= 24 * 60;
      const minuteIsHoliday = isMinuteNextDay ? isNextDayHoliday : isHoliday;

      // REGLA LEGAL ESTRICTA: Las primeras 8 horas completas (≤ 480 min) son ordinarias.
      // Cero horas extras dentro de los 480 minutos. Solo a partir del minuto 481 se generan extras.
      if (minuteCount < standardMinutes) {
        if (minuteIsHoliday) {
          if (isNight) {
            regNightHolidayMinutes++;
          } else {
            regDayHolidayMinutes++;
          }
        } else {
          if (isNight) {
            regNightRegularMinutes++;
          } else {
            regDayRegularMinutes++;
          }
        }
      } else {
        if (minuteIsHoliday) {
          otHolidayMinutes++;
        } else {
          otRegularMinutes++;
        }
      }
      minuteCount++;
    }
  };

  processInterval(s1, e1);
  if (s2 && e2 && s2 !== "00:00" && e2 !== "00:00") {
    processInterval(s2, e2);
  }

  const totalMinutes = minuteCount;
  const hoursWorked = Math.round((totalMinutes / 60) * 100) / 100;
  const formattedDuration = formatMinutesToHours(totalMinutes);

  const regDayMinutes = regDayRegularMinutes + regDayHolidayMinutes;
  const regNightMinutes = regNightRegularMinutes + regNightHolidayMinutes;
  const regularDayHours = Math.round((regDayMinutes / 60) * 100) / 100;
  const regularNightHours = Math.round((regNightMinutes / 60) * 100) / 100;
  const regularHours = Math.round((regularDayHours + regularNightHours) * 100) / 100;
  const overtimeHours = Math.max(0, Math.round(((otRegularMinutes + otHolidayMinutes) / 60) * 100) / 100);

  // Multiplicador base diurno
  const dayMultiplier = isHoliday
    ? PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER
    : PAYROLL_CONSTANTS.REGULAR_MULTIPLIER;

  // Pago de horas ordinarias diurnas (usando minutos exactos en punto flotante sin truncar)
  const regularDayPayment =
    (regDayRegularMinutes / 60) * hourlyRate * PAYROLL_CONSTANTS.REGULAR_MULTIPLIER +
    (regDayHolidayMinutes / 60) * hourlyRate * PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER;

  // Pago de horas ordinarias nocturnas (Recargo Nocturno Ordinario 1.35x y Festivo RNF 2.25x)
  const regularNightPayment =
    (regNightRegularMinutes / 60) * hourlyRate * PAYROLL_CONSTANTS.NIGHT_ORDINARY_MULTIPLIER +
    (regNightHolidayMinutes / 60) * hourlyRate * (PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER + PAYROLL_CONSTANTS.NIGHT_SURCHARGE_RATE);

  const regularPayment = regularDayPayment + regularNightPayment;

  // Pago de horas extras
  const overtimePayment =
    (otRegularMinutes / 60) * hourlyRate * PAYROLL_CONSTANTS.OVERTIME_DAY_MULTIPLIER +
    (otHolidayMinutes / 60) * hourlyRate * (PAYROLL_CONSTANTS.HOLIDAY_MULTIPLIER * PAYROLL_CONSTANTS.OVERTIME_DAY_MULTIPLIER);

  const totalPayment = Math.round(regularPayment + overtimePayment);

  return {
    hourlyRate: Math.round(hourlyRate * 100) / 100,
    totalMinutes,
    hoursWorked,
    formattedDuration,
    regularHours: Math.round(regularHours * 100) / 100,
    regularDayHours,
    regularNightHours,
    overtimeHours: Math.round(overtimeHours * 100) / 100,
    isHoliday,
    multiplierUsed: dayMultiplier,
    regularPayment: Math.round(regularPayment),
    regularDayPayment: Math.round(regularDayPayment),
    regularNightPayment: Math.round(regularNightPayment),
    overtimePayment: Math.round(overtimePayment),
    totalPayment,
  };
}

/**
 * Compatibilidad con llamada directa por ShiftType usando los horarios exactos de constants.ts
 */
export function calculateShiftPayment(
  baseSalary: number,
  shiftType: ShiftTypeValue,
  isHoliday: boolean = false
): ShiftCalculationResult {
  const schedule = EXACT_SHIFTS[shiftType];
  return calculateShiftWithTimes(
    baseSalary,
    schedule.startTime1,
    schedule.endTime1,
    schedule.startTime2,
    schedule.endTime2,
    isHoliday
  );
}

export interface TransportAllowanceResult {
  entitled: boolean;
  baseSalary: number;
  salaryThreshold: number; // 2 * SMMLV
  monthlyAllowance: number;
  dailyAllowance: number;
  daysWorked: number;
  proportionalAllowance: number;
  reason: string;
}

/**
 * Calcula el auxilio de transporte proporcional según la legislación colombiana (Ley 15 de 1959 y Decreto 1258 de 1959).
 * - Aplica únicamente si el salario base es menor o igual a 2 SMMLV.
 * - Es proporcional a los días laborados en el período (base 30 días al mes).
 */
export function calculateTransportAllowance(
  baseSalary: number,
  daysWorked: number = 30
): TransportAllowanceResult {
  const threshold =
    PAYROLL_CONSTANTS.MAX_SMMLV_FOR_TRANSPORT *
    PAYROLL_CONSTANTS.MINIMUM_WAGE_2026;
  const entitled = baseSalary <= threshold;
  const monthlyAllowance = PAYROLL_CONSTANTS.TRANSPORT_ALLOWANCE_2026;
  const dailyAllowance = Math.round((monthlyAllowance / 30) * 100) / 100;

  if (!entitled) {
    return {
      entitled: false,
      baseSalary,
      salaryThreshold: threshold,
      monthlyAllowance: 0,
      dailyAllowance: 0,
      daysWorked,
      proportionalAllowance: 0,
      reason: `No aplica: Salario base ($${baseSalary.toLocaleString("es-CO")}) supera el límite de 2 SMMLV ($${threshold.toLocaleString("es-CO")})`,
    };
  }

  // Proporcional a los días laborados
  const effectiveDays = Math.min(Math.max(0, daysWorked), 30);
  const proportionalAllowance = Math.round(dailyAllowance * effectiveDays);

  return {
    entitled: true,
    baseSalary,
    salaryThreshold: threshold,
    monthlyAllowance,
    dailyAllowance,
    daysWorked: effectiveDays,
    proportionalAllowance,
    reason: `Aplica auxilio proporcional: ${effectiveDays} días x $${Math.round(dailyAllowance).toLocaleString("es-CO")}/día`,
  };
}

export interface DetailedShiftHours {
  extraDayHours: number; // HORA EXTRA DIURNA (HED)
  extraNightHours: number; // HORA EXTRA NOCTURNA (HEN)
  extraHolidayDayHours: number; // HORA EXTRA DIURNA FESTIVA (HEDF)
  extraHolidayNightHours: number; // HORA EXTRA NOCTURNA FESTIVA (HENF)
  holidayDayHours: number; // FESTIVO (Diurno Ordinario en Festivo)
  regularHours: number; // DIURNO ORDINARIO (en día hábil)
  nightSurchargeHours: number; // NOCTURNO ORDINARIO (en día hábil)
  holidayNightHours: number; // NOCTURNO FESTIVO (en festivo)
  totalHours: number;
}

/**
 * Desglosa las horas de un turno en las 8 columnas legales de la planilla manual de Action Fitness:
 * - HORA EXTRA DIURNA
 * - HORA EXTRA NOCTURNA
 * - HORA EXTRA DIURNA FESTIVA
 * - HORA EXTRA NOCTURNA FESTIVA
 * - FESTIVO
 * - DIURNO ORDINARIO
 * - NOCTURNO ORDINARIO
 * - NOCTURNO FESTIVO
 */
export function calculateDetailedShiftHours(
  startTime1: string,
  endTime1: string,
  startTime2?: string | null,
  endTime2?: string | null,
  isHoliday: boolean = false,
  isNextDayHoliday: boolean = false
): DetailedShiftHours {
  const s1 = normalizeTimeString(startTime1);
  const e1 = normalizeTimeString(endTime1);
  const s2 = startTime2 ? normalizeTimeString(startTime2) : null;
  const e2 = endTime2 ? normalizeTimeString(endTime2) : null;

  if (
    !s1 ||
    !e1 ||
    (s1 === "00:00" && e1 === "00:00" && (!s2 || s2 === "00:00"))
  ) {
    return {
      extraDayHours: 0,
      extraNightHours: 0,
      extraHolidayDayHours: 0,
      extraHolidayNightHours: 0,
      holidayDayHours: 0,
      regularHours: 0,
      nightSurchargeHours: 0,
      holidayNightHours: 0,
      totalHours: 0,
    };
  }

  // Jornada máxima ordinaria: 8 horas (480 minutos)
  const standardMinutes = PAYROLL_CONSTANTS.STANDARD_SHIFT_HOURS * 60; // 480 min

  let ordDayRegularMinutes = 0;
  let ordDayHolidayMinutes = 0;
  let ordNightRegularMinutes = 0;
  let ordNightHolidayMinutes = 0;
  let otDayRegularMinutes = 0;
  let otDayHolidayMinutes = 0;
  let otNightRegularMinutes = 0;
  let otNightHolidayMinutes = 0;
  let minuteCount = 0;

  const processInterval = (startStr: string, endStr: string) => {
    const [h1, m1] = startStr.split(":").map(Number);
    const [h2, m2] = endStr.split(":").map(Number);
    if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return;

    let startMin = h1 * 60 + m1;
    let endMin = h2 * 60 + m2;
    if (endMin < startMin) endMin += 24 * 60; // cruce de medianoche

    const nightStart = PAYROLL_CONSTANTS.NIGHT_SHIFT_START_MINUTES; // 1140 (19:00)
    const nightEnd = PAYROLL_CONSTANTS.NIGHT_SHIFT_END_MINUTES;     // 360 (06:00)

    for (let i = startMin; i < endMin; i++) {
      const minOfDay = i % (24 * 60);
      const isNight = minOfDay >= nightStart || minOfDay < nightEnd;
      const isMinuteNextDay = i >= 24 * 60;
      const minuteIsHoliday = isMinuteNextDay ? isNextDayHoliday : isHoliday;

      // REGLA LEGAL ESTRICTA: Las primeras 8 horas completas (≤ 480 min) son ordinarias.
      // Cero horas extras dentro de los 480 minutos. Solo a partir del minuto 481 se generan extras.
      if (minuteCount < standardMinutes) {
        if (minuteIsHoliday) {
          if (isNight) {
            ordNightHolidayMinutes++;
          } else {
            ordDayHolidayMinutes++;
          }
        } else {
          if (isNight) {
            ordNightRegularMinutes++;
          } else {
            ordDayRegularMinutes++;
          }
        }
      } else {
        if (minuteIsHoliday) {
          if (isNight) {
            otNightHolidayMinutes++;
          } else {
            otDayHolidayMinutes++;
          }
        } else {
          if (isNight) {
            otNightRegularMinutes++;
          } else {
            otDayRegularMinutes++;
          }
        }
      }
      minuteCount++;
    }
  };

  processInterval(s1, e1);
  if (s2 && e2 && s2 !== "00:00" && e2 !== "00:00") {
    processInterval(s2, e2);
  }

  return {
    extraDayHours: Math.round((otDayRegularMinutes / 60) * 100) / 100,
    extraNightHours: Math.round((otNightRegularMinutes / 60) * 100) / 100,
    extraHolidayDayHours: Math.round((otDayHolidayMinutes / 60) * 100) / 100,
    extraHolidayNightHours: Math.round((otNightHolidayMinutes / 60) * 100) / 100,
    holidayDayHours: Math.round((ordDayHolidayMinutes / 60) * 100) / 100,
    regularHours: Math.round((ordDayRegularMinutes / 60) * 100) / 100,
    nightSurchargeHours: Math.round((ordNightRegularMinutes / 60) * 100) / 100,
    holidayNightHours: Math.round((ordNightHolidayMinutes / 60) * 100) / 100,
    totalHours: Math.round((minuteCount / 60) * 100) / 100,
  };
}

