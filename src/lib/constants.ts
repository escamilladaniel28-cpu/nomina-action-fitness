export type ShiftTypeValue = "AM" | "PM" | "PARTIDO" | "INTERMEDIO" | "DESCANSO";
export type RoleValue = "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";

export interface ShiftSchedule {
  startTime1: string;
  endTime1: string;
  startTime2?: string;
  endTime2?: string;
  totalMinutes: number;
  totalHours: number; // en formato decimal para cálculos
  formattedDuration: string; // ej. "7h 25m"
  label: string;
}

export const EXACT_SHIFTS: Record<ShiftTypeValue, ShiftSchedule> = {
  AM: {
    startTime1: "05:00",
    endTime1: "13:00",
    totalMinutes: 480,
    totalHours: 8.0,
    formattedDuration: "8 horas",
    label: "AM (05:00 a 13:00 - 8 horas)",
  },
  PM: {
    startTime1: "13:00",
    endTime1: "21:00",
    totalMinutes: 480,
    totalHours: 8.0,
    formattedDuration: "8 horas",
    label: "PM (13:00 a 21:00 - 8 horas)",
  },
  INTERMEDIO: {
    startTime1: "10:00",
    endTime1: "18:00",
    totalMinutes: 480,
    totalHours: 8.0,
    formattedDuration: "8 horas",
    label: "INTERMEDIO (10:00 a 18:00 - 8 horas)",
  },
  PARTIDO: {
    startTime1: "05:20",
    endTime1: "09:35",
    startTime2: "17:10",
    endTime2: "20:20",
    totalMinutes: 445, // 255 + 190 = 445 min (7 horas y 25 minutos)
    totalHours: 445 / 60, // ~7.4167 horas
    formattedDuration: "7h 25m",
    label: "PARTIDO - Coaches (05:20 a 09:35 y 17:10 a 20:20 - 7h 25m)",
  },
  DESCANSO: {
    startTime1: "00:00",
    endTime1: "00:00",
    totalMinutes: 0,
    totalHours: 0,
    formattedDuration: "0 horas",
    label: "DESCANSO (Día libre / No laborado)",
  },
};

// Constantes Legales de Nómina Colombia 2026
export const SMMLV_2026 = 1_750_905;
export const LIMITE_AUXILIO_TRANSPORTE = 3_501_810; // 2 * SMMLV_2026
export const AUXILIO_TRANSPORTE_MENSUAL = 249_095;
export const AUXILIO_TRANSPORTE_QUINCENAL = 124_548; // Math.round(249_095 / 2) = 124_548

// Salarios Base asignados automáticamente por Rol
export const ROLE_BASE_SALARIES: Record<RoleValue, number> = {
  COACH: 1_750_905,
  COACH_PRO: 2_200_000,
  ASESOR: 1_750_905,
  ASEADOR: 1_750_905,
};

export function getBaseSalaryByRole(role: string): number {
  const clean = role ? (role.toUpperCase().trim() as RoleValue) : "COACH";
  return ROLE_BASE_SALARIES[clean] ?? SMMLV_2026;
}

// Sedes de Action Fitness Barranquilla y Centros de Costo
export interface ActionFitnessLocation {
  name: string;
  costCenterCode: string;
  label: string;
}

export const ACTION_FITNESS_LOCATIONS: ActionFitnessLocation[] = [
  { name: "Plaza Campestre", costCenterCode: "075", label: "075 - Plaza Campestre" },
  { name: "CC Viva", costCenterCode: "046", label: "046 - CC Viva" },
  { name: "Altos Prado", costCenterCode: "062", label: "062 - Altos Prado" },
  { name: "Calle 77", costCenterCode: "077", label: "077 - Calle 77" },
];

export const PAYROLL_CONSTANTS = {
  // Divisor mensual legal Colombia (Ley 2101 / 2026: 42 hrs/sem = 210 hrs/mes)
  MONTHLY_HOURS_DIVISOR: 210,

  // Jornada diaria ordinaria estándar (horas)
  STANDARD_SHIFT_HOURS: 8,

  // Límite legal máximo de horas extras diarias (Art. 22 Ley 50 de 1990)
  MAX_DAILY_OVERTIME_HOURS: 2,

  // Horario Nocturno (Regla legal Colombia: 19:00 / 7:00 PM a 06:00 / 6:00 AM)
  NIGHT_SHIFT_START_HOUR: 19, // 19:00 (7:00 PM)
  NIGHT_SHIFT_START_MINUTES: 19 * 60, // 1140 minutos
  NIGHT_SHIFT_END_HOUR: 6, // 06:00 (6:00 AM) - Límite legal estricto Colombia (Art. 160 CST)
  NIGHT_SHIFT_END_MINUTES: 6 * 60, // 360 minutos

  // Factores de recargo nocturno (35%)
  NIGHT_SURCHARGE_RATE: 0.35, // Recargo del 35%
  NIGHT_ORDINARY_MULTIPLIER: 1.35, // Factor ordinario nocturno (1.00 + 0.35 = 1.35)

  // Parámetros Salario Mínimo y Auxilio de Transporte Colombia 2026
  MINIMUM_WAGE_2026: SMMLV_2026,
  TRANSPORT_ALLOWANCE_2026: AUXILIO_TRANSPORTE_MENSUAL,
  MAX_SMMLV_FOR_TRANSPORT: 2, // Tope legal: hasta 2 SMMLV ($3.501.810 COP)
  LIMITE_AUXILIO_TRANSPORTE: LIMITE_AUXILIO_TRANSPORTE,

  // Multiplicadores
  HOLIDAY_MULTIPLIER: 1.90, // Recargo dominical / festivo
  OVERTIME_DAY_MULTIPLIER: 1.25, // Hora extra diurna
  REGULAR_MULTIPLIER: 1.00, // Hora ordinaria estándar
};

export interface ColombianHoliday {
  date: string; // Formato YYYY-MM-DD
  name: string;
}

/**
 * Festivos oficiales de Colombia para 2025 y 2026
 * Conforme a la Ley 51 de 1983 (Ley Emiliani)
 */
export const COLOMBIAN_HOLIDAYS_2025_2026: ColombianHoliday[] = [
  // --- AÑO 2025 ---
  { date: "2025-01-01", name: "Año Nuevo" },
  { date: "2025-01-06", name: "Reyes Magos" },
  { date: "2025-03-24", name: "Día de San José" },
  { date: "2025-04-17", name: "Jueves Santo" },
  { date: "2025-04-18", name: "Viernes Santo" },
  { date: "2025-05-01", name: "Día del Trabajo" },
  { date: "2025-06-02", name: "Día de la Ascensión" },
  { date: "2025-06-23", name: "Corpus Christi" },
  { date: "2025-06-30", name: "Sagrado Corazón de Jesús / San Pedro y San Pablo" },
  { date: "2025-07-20", name: "Día de la Independencia de Colombia" },
  { date: "2025-08-07", name: "Batalla de Boyacá" },
  { date: "2025-08-18", name: "La Asunción de la Virgen" },
  { date: "2025-10-13", name: "Día de la Raza" },
  { date: "2025-11-03", name: "Día de Todos los Santos" },
  { date: "2025-11-17", name: "Independencia de Cartagena" },
  { date: "2025-12-08", name: "Inmaculada Concepción" },
  { date: "2025-12-25", name: "Navidad" },

  // --- AÑO 2026 ---
  { date: "2026-01-01", name: "Año Nuevo" },
  { date: "2026-01-12", name: "Reyes Magos" },
  { date: "2026-03-23", name: "Día de San José" },
  { date: "2026-04-02", name: "Jueves Santo" },
  { date: "2026-04-03", name: "Viernes Santo" },
  { date: "2026-05-01", name: "Día del Trabajo" },
  { date: "2026-05-18", name: "Día de la Ascensión" },
  { date: "2026-06-08", name: "Corpus Christi" },
  { date: "2026-06-15", name: "Sagrado Corazón de Jesús" },
  { date: "2026-06-29", name: "San Pedro y San Pablo" },
  { date: "2026-07-20", name: "Día de la Independencia de Colombia" },
  { date: "2026-08-07", name: "Batalla de Boyacá" },
  { date: "2026-08-17", name: "La Asunción de la Virgen" },
  { date: "2026-10-12", name: "Día de la Raza" },
  { date: "2026-11-02", name: "Día de Todos los Santos" },
  { date: "2026-11-16", name: "Independencia de Cartagena" },
  { date: "2026-12-08", name: "Inmaculada Concepción" },
  { date: "2026-12-25", name: "Navidad" },
];

/**
 * Función que detecta si una fecha es festivo oficial en Colombia o día domingo/sábado.
 * IMPORTANTE (Regla Operativa Action Fitness):
 * - Los domingos se pagan como día normal (tarifa ordinaria 1.00x).
 * - Devuelve isHoliday: false si es domingo (a menos que coincida con un festivo oficial).
 * - Únicamente los festivos oficiales generan recargo festivo (isHoliday: true, 1.90x).
 */
export function isColombianHolidayOrSunday(dateInput: string | Date): {
  isHoliday: boolean;
  isSunday: boolean;
  isSaturday: boolean;
  holidayName?: string;
  description: string;
} {
  let dateStr = "";
  let dayOfWeek = -1;

  if (typeof dateInput === "string") {
    // Si viene en formato ISO o YYYY-MM-DD
    dateStr = dateInput.split("T")[0];
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      // Usamos Date.UTC con mediodía para evitar desfases de zona horaria
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      dayOfWeek = dt.getUTCDay(); // 0 es Domingo, 6 es Sábado
    }
  } else if (dateInput instanceof Date) {
    const y = dateInput.getUTCFullYear();
    const m = String(dateInput.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dateInput.getUTCDate()).padStart(2, "0");
    dateStr = `${y}-${m}-${d}`;
    dayOfWeek = dateInput.getUTCDay();
  }

  const isSunday = dayOfWeek === 0;
  const isSaturday = dayOfWeek === 6;
  const holidayFound = COLOMBIAN_HOLIDAYS_2025_2026.find((h) => h.date === dateStr);

  // Si coincide con un festivo oficial de Colombia (incluso si cae en domingo o sábado)
  if (holidayFound) {
    return {
      isHoliday: true,
      isSunday,
      isSaturday,
      holidayName: isSunday ? `${holidayFound.name} (Festivo en Domingo)` : holidayFound.name,
      description: `Día Festivo Oficial: ${holidayFound.name} (Recargo 1.90x)`,
    };
  }

  // Si es Domingo ordinario: Action Fitness lo paga a tarifa normal (sin recargo festivo)
  if (isSunday) {
    return {
      isHoliday: false,
      isSunday: true,
      isSaturday: false,
      holidayName: "Domingo (Tarifa Normal)",
      description: "Día Domingo (Tarifa ordinaria Action Fitness 1.00x)",
    };
  }

  // Si es Sábado ordinario: día hábil ordinario
  if (isSaturday) {
    return {
      isHoliday: false,
      isSunday: false,
      isSaturday: true,
      holidayName: "Sábado (Tarifa Normal)",
      description: "Día Sábado (Tarifa ordinaria 1.00x)",
    };
  }

  // Lunes a Viernes ordinario
  return {
    isHoliday: false,
    isSunday: false,
    isSaturday: false,
    description: "Día ordinario hábil (1.00x)",
  };
}

/**
 * Valida si un turno PARTIDO es permitido en la fecha dada.
 * Regla de negocio de Action Fitness:
 * "Los turnos partidos solo se laboran de lunes a viernes"
 * Se bloquea si la fecha cae en Sábado, Domingo o es un día Festivo oficial.
 */
export function isPartidoAllowedOnDate(dateInput: string | Date): {
  allowed: boolean;
  reason?: string;
} {
  const check = isColombianHolidayOrSunday(dateInput);
  if (check.isSaturday || check.isSunday || check.isHoliday) {
    return {
      allowed: false,
      reason: "Los turnos partidos solo se laboran de lunes a viernes",
    };
  }
  return { allowed: true };
}

/**
 * Retorna el horario predeterminado para un tipo de turno y una fecha específica.
 * Regla operativa de Action Fitness:
 * - En días hábiles (lunes a viernes no festivos):
 *   - Turno AM: 05:00 a 13:00 (8 horas).
 *   - Turno PM: 13:00 a 21:00 (8 horas).
 *   - Turno INTERMEDIO: 10:00 a 18:00 (8 horas).
 *   - Turno PARTIDO: 05:20 a 09:35 y 17:10 a 20:20 (7h 25m).
 * - En fines de semana (sábados, domingos) y festivos oficiales:
 *   - Turno AM: 07:00 a 13:00 (6 horas - horario único de servicio de coach).
 *   - Turno PM: 13:00 a 21:00 (8 horas - exclusivamente bajo excepción de novedad / evento especial).
 */
export function getShiftScheduleForDate(
  shiftType: ShiftTypeValue,
  dateInput: string | Date
): ShiftSchedule {
  if (shiftType === "DESCANSO") {
    return EXACT_SHIFTS.DESCANSO;
  }
  const base = EXACT_SHIFTS[shiftType];
  const check = isColombianHolidayOrSunday(dateInput);
  const isWeekendOrHoliday = check.isSaturday || check.isSunday || check.isHoliday;

  if (isWeekendOrHoliday) {
    if (shiftType === "AM") {
      return {
        ...base,
        startTime1: "07:00",
        endTime1: "13:00",
        totalMinutes: 360,
        totalHours: 6.0,
        formattedDuration: "6 horas",
        label: `${shiftType} (07:00 a 13:00 - 6 horas [Fin de semana / Festivo])`,
      };
    }
    if (shiftType === "PM") {
      return {
        ...base,
        startTime1: "13:00",
        endTime1: "21:00",
        totalMinutes: 480,
        totalHours: 8.0,
        formattedDuration: "8 horas",
        label: `PM (13:00 a 21:00 - 8 horas [Novedad / Evento Especial en FDS])`,
      };
    }
  }
  return base;
}


