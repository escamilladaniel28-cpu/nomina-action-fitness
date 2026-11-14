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
 * Calcula la fecha del Domingo de Pascua (Resurrección) para cualquier año del calendario gregoriano.
 * Algoritmo de Butcher / Meeus.
 */
export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3: Marzo, 4: Abril
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

function formatDateUTC(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getNextMonday(date: Date): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDay(); // 0: Domingo, 1: Lunes, ...
  if (day === 1) return d; // Si ya cae lunes, se mantiene
  const daysToAdd = day === 0 ? 1 : 8 - day;
  d.setUTCDate(d.getUTCDate() + daysToAdd);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Genera la lista oficial y dinámica de festivos de Colombia para cualquier año (Ley 51 de 1983 - Ley Emiliani).
 * Funciona de manera perpetua para 2026, 2027, 2028, 2029, 2030...
 */
export function getColombianHolidays(year: number): ColombianHoliday[] {
  const holidays: ColombianHoliday[] = [];

  const addHoliday = (date: Date, name: string) => {
    holidays.push({ date: formatDateUTC(date), name });
  };

  const addEmilianiHoliday = (month: number, day: number, name: string) => {
    const rawDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    addHoliday(getNextMonday(rawDate), name);
  };

  // 1. Festivos Fijos (invariables)
  addHoliday(new Date(Date.UTC(year, 0, 1, 12, 0, 0)), "Año Nuevo");
  addHoliday(new Date(Date.UTC(year, 4, 1, 12, 0, 0)), "Día del Trabajo");
  addHoliday(new Date(Date.UTC(year, 6, 20, 12, 0, 0)), "Día de la Independencia de Colombia");
  addHoliday(new Date(Date.UTC(year, 7, 7, 12, 0, 0)), "Batalla de Boyacá");
  addHoliday(new Date(Date.UTC(year, 11, 8, 12, 0, 0)), "Inmaculada Concepción");
  addHoliday(new Date(Date.UTC(year, 11, 25, 12, 0, 0)), "Navidad");

  // 2. Festivos Ley Emiliani (se trasladan al lunes siguiente)
  addEmilianiHoliday(1, 6, "Reyes Magos");
  addEmilianiHoliday(3, 19, "Día de San José");
  addEmilianiHoliday(6, 29, "San Pedro y San Pablo");
  addEmilianiHoliday(8, 15, "La Asunción de la Virgen");
  addEmilianiHoliday(10, 12, "Día de la Raza");
  addEmilianiHoliday(11, 1, "Día de Todos los Santos");
  addEmilianiHoliday(11, 11, "Independencia de Cartagena");

  // 3. Festivos con fecha móvil referenciada a la Pascua
  const easter = getEasterSunday(year);
  addHoliday(addDays(easter, -3), "Jueves Santo");
  addHoliday(addDays(easter, -2), "Viernes Santo");
  addHoliday(addDays(easter, 43), "Día de la Ascensión");
  addHoliday(addDays(easter, 64), "Corpus Christi");
  addHoliday(addDays(easter, 71), "Sagrado Corazón de Jesús");

  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Compatibilidad hacia atrás: Festivos para 2025 y 2026 generados dinámicamente
 */
export const COLOMBIAN_HOLIDAYS_2025_2026: ColombianHoliday[] = [
  ...getColombianHolidays(2025),
  ...getColombianHolidays(2026),
];

/**
 * Función que detecta si una fecha es festivo oficial en Colombia o día domingo/sábado.
 * IMPORTANTE (Regla Operativa Action Fitness):
 * - Los domingos y festivos oficiales se liquidan con recargo dominical/festivo (1.90x).
 * - Devuelve isHoliday: true si es festivo oficial o domingo.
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
  let year = 2026;

  if (typeof dateInput === "string") {
    // Si viene en formato ISO o YYYY-MM-DD
    dateStr = dateInput.split("T")[0];
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      year = y;
      // Usamos Date.UTC con mediodía para evitar desfases de zona horaria
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      dayOfWeek = dt.getUTCDay(); // 0 es Domingo, 6 es Sábado
    }
  } else if (dateInput instanceof Date) {
    year = dateInput.getUTCFullYear();
    const y = year;
    const m = String(dateInput.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dateInput.getUTCDate()).padStart(2, "0");
    dateStr = `${y}-${m}-${d}`;
    dayOfWeek = dateInput.getUTCDay();
  }

  const isSunday = dayOfWeek === 0;
  const isSaturday = dayOfWeek === 6;

  // Búsqueda dinámica en festivos del año correspondiente
  const holidaysOfYear = getColombianHolidays(year);
  const holidayFound = holidaysOfYear.find((h) => h.date === dateStr);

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

  // Si es Domingo: Recargo Dominical (1.90x)
  if (isSunday) {
    return {
      isHoliday: true,
      isSunday: true,
      isSaturday: false,
      holidayName: "Domingo (Recargo Dominical)",
      description: "Día Domingo (Recargo Dominical 1.90x)",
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
 * Evalúa si el día siguiente a una fecha dada es domingo o día festivo oficial en Colombia.
 * Esencial para turnos nocturnos que cruzan la medianoche (ej. 22:00 a 06:00).
 */
export function isNextDayHolidayOrSunday(dateInput: string | Date): boolean {
  let y = 2026, m = 1, d = 1;
  if (typeof dateInput === "string") {
    const parts = dateInput.split("T")[0].split("-").map(Number);
    y = parts[0];
    m = parts[1];
    d = parts[2];
  } else if (dateInput instanceof Date) {
    y = dateInput.getUTCFullYear();
    m = dateInput.getUTCMonth() + 1;
    d = dateInput.getUTCDate();
  }
  const nextDate = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));
  return isColombianHolidayOrSunday(nextDate).isHoliday;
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


