import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateShiftWithTimes } from "@/lib/calculations";
import { isPeriodClosedForDate } from "@/lib/payroll-period-utils";
import { ShiftType } from "@prisma/client";
import {
  EXACT_SHIFTS,
  getShiftScheduleForDate,
  ShiftTypeValue,
  isColombianHolidayOrSunday,
  isNextDayHolidayOrSunday,
  isPartidoAllowedOnDate,
  PAYROLL_CONSTANTS,
} from "@/lib/constants";
import { WorkLogSchema } from "@/lib/validations";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const paramEmployeeId = searchParams.get("employeeId");

    // REGLA DE SEGURIDAD:
    // Si es EMPLEADO, solo puede consultar sus propios registros
    let targetEmployeeId = paramEmployeeId;
    if (session.user.role === "EMPLOYEE") {
      targetEmployeeId = session.user.employeeId || "unauthorized";
    }

    const where = targetEmployeeId ? { employeeId: targetEmployeeId } : {};

    const workLogs = await prisma.workLog.findMany({
      where,
      include: {
        employee: {
          include: {
            location: true,
          },
        },
        location: true,
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(workLogs);
  } catch (error) {
    console.error("Error fetching work logs:", error);
    return NextResponse.json(
      { error: "Error al consultar los registros de turnos" },
      { status: 500 }
    );
  }
}

function parseTimeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

interface TimeInterval {
  start: number;
  end: number;
}

function getShiftIntervals(
  s1: string,
  e1: string,
  s2?: string | null,
  e2?: string | null,
  isPartido?: boolean,
  isDescanso?: boolean
): TimeInterval[] {
  if (isDescanso || (s1 === "00:00" && e1 === "00:00")) {
    return [];
  }
  const intervals: TimeInterval[] = [];
  let start1 = parseTimeToMinutes(s1);
  let end1 = parseTimeToMinutes(e1);
  if (end1 <= start1) end1 += 1440; // Turno nocturno que cruza medianoche
  intervals.push({ start: start1, end: end1 });

  if (isPartido && s2 && e2) {
    let start2 = parseTimeToMinutes(s2);
    let end2 = parseTimeToMinutes(e2);
    if (end2 <= start2) end2 += 1440;
    intervals.push({ start: start2, end: end2 });
  }

  return intervals;
}

function doIntervalsOverlap(i1: TimeInterval, i2: TimeInterval): boolean {
  return Math.max(i1.start, i2.start) < Math.min(i1.end, i2.end);
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const body = await request.json();

    // 1. VALIDACIÓN ZOD EN EL BACKEND:
    // Se ejecuta al inicio de la petición antes de cualquier otra validación
    try {
      WorkLogSchema.parse(body);
    } catch (err: any) {
      const errorMsg =
        err?.errors?.[0]?.message ||
        err?.message ||
        "Datos de turno inválidos";
      return NextResponse.json({ error: errorMsg }, { status: 400 });
    }

    let {
      employeeId,
      locationId,
      date,
      shiftType,
      startTime1,
      endTime1,
      startTime2,
      endTime2,
      authorizedBy,
      isHoliday = false,
      authorizedNovedad = false,
    } = body;

    // REGLA DE SEGURIDAD:
    // Si es EMPLEADO, únicamente puede registrar turnos para su propio perfil
    if (session.user.role === "EMPLOYEE") {
      if (!session.user.employeeId) {
        return NextResponse.json(
          { error: "Tu usuario no está vinculado a un perfil de empleado" },
          { status: 403 }
        );
      }
      employeeId = session.user.employeeId;
    }

    if (!employeeId || !date || !shiftType) {
      return NextResponse.json(
        { error: "Empleado, fecha y tipo de turno son requeridos" },
        { status: 400 }
      );
    }

    if (!authorizedBy || !String(authorizedBy).trim()) {
      return NextResponse.json(
        { error: "El campo 'Persona que Autoriza' es obligatorio" },
        { status: 400 }
      );
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "El empleado no existe" },
        { status: 404 }
      );
    }

    // VERIFICACIÓN DE PERÍODO / QUINCENA CERRADA:
    // Si la quincena de esta fecha ya fue cerrada por la Gerencia, se prohíbe crear turnos
    const targetDateForPeriod = new Date(date);
    // BLOQUEO LEGAL POR CIERRE DE QUINCENA
    const periodCheck = await isPeriodClosedForDate(date, prisma);
    if (periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: La quincena ${periodCheck.periodCode} ya ha sido CERRADA y PAGADA por la Gerencia (Cerrada por ${periodCheck.closedByEmail || "Gerencia"}). No se pueden agregar nuevos registros en un período cerrado.`,
        },
        { status: 403 }
      );
    }

    // VALIDACIÓN OPERATIVA ACTION FITNESS: TURNOS PARTIDOS
    // Los turnos partidos solo se laboran de lunes a viernes (no sábados, domingos ni festivos)
    if (shiftType === "PARTIDO") {
      const partidoCheck = isPartidoAllowedOnDate(date);
      if (!partidoCheck.allowed) {
        return NextResponse.json(
          { error: partidoCheck.reason || "Los turnos partidos solo se laboran de lunes a viernes" },
          { status: 400 }
        );
      }
    }

    // Detección automática de festivo/domingo para Colombia (día actual y día siguiente para cruces de medianoche)
    const holidayCheck = isColombianHolidayOrSunday(date);
    const resolvedIsHoliday = holidayCheck.isHoliday;
    const isNextDayHoliday = isNextDayHolidayOrSunday(date);
    const isWeekendOrHoliday = holidayCheck.isSaturday || holidayCheck.isSunday || holidayCheck.isHoliday;
    const isCoach = employee.role === "COACH" || employee.role === "COACH_PRO";

    // VALIDACIÓN OPERATIVA ACTION FITNESS: HORARIO ÚNICO DE FIN DE SEMANA PARA COACHES
    // Los sábados, domingos y festivos no hay servicio de coach en la tarde (entrenamiento libre).
    // El único turno permitido es AM (07:00 a 13:00), a menos que se autorice expresamente por novedad.
    if (isCoach && isWeekendOrHoliday && shiftType === "PM" && !authorizedNovedad) {
      return NextResponse.json(
        {
          error:
            "Regla operativa Action Fitness: Los sábados, domingos y festivos no hay servicio de coach en la tarde (gimnasio libre). El turno permitido es AM (07:00 a 13:00). Para registrar turno PM debe autorizarse como novedad por evento especial.",
        },
        { status: 400 }
      );
    }

    const isDescanso = shiftType === "DESCANSO";
    const defaults = getShiftScheduleForDate(shiftType as ShiftTypeValue, date);
    const s1 = isDescanso ? "00:00" : (startTime1 || defaults.startTime1);
    const e1 = isDescanso ? "00:00" : (endTime1 || defaults.endTime1);
    const s2 = isDescanso ? null : (shiftType === "PARTIDO" ? (startTime2 || defaults.startTime2 || null) : null);
    const e2 = isDescanso ? null : (shiftType === "PARTIDO" ? (endTime2 || defaults.endTime2 || null) : null);

    const calculation = calculateShiftWithTimes(
      employee.baseSalary,
      s1,
      e1,
      s2,
      e2,
      resolvedIsHoliday,
      isNextDayHoliday
    );

    // VALIDACIÓN LEGAL 1: El turno individual no puede exceder 2 horas extras
    if (calculation.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS) {
      return NextResponse.json(
        {
          error: `Infracción legal: No está permitido registrar más de 2 horas extras al día según el Código Sustantivo del Trabajo (Art. 22 Ley 50 de 1990). Este turno calcula ${calculation.overtimeHours} horas extras (jornada de ${calculation.formattedDuration}).`,
        },
        { status: 400 }
      );
    }

    // VALIDACIÓN LEGAL 2: Acumulado diario en Base de Datos para el empleado
    // Evita registrar múltiples turnos que en conjunto sumen más de 2 horas extras al día
    const targetDate = new Date(date);
    const dateStr = typeof date === "string" ? date.split("T")[0] : targetDate.toISOString().split("T")[0];
    const [y, m, d] = dateStr.split("-").map(Number);
    const startOfDay = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

    const existingLogsForDay = await prisma.workLog.findMany({
      where: {
        employeeId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    // VALIDACIÓN OPERATIVA: Detección y bloqueo estricto de turnos solapados
    // Un empleado no puede registrar dos turnos cuyas horas se crucen el mismo día
    const isNewShiftPartido = shiftType === "PARTIDO";
    const newIntervals = getShiftIntervals(s1, e1, s2, e2, isNewShiftPartido, isDescanso);

    for (const existingLog of existingLogsForDay) {
      const existingIntervals = getShiftIntervals(
        existingLog.startTime1,
        existingLog.endTime1,
        existingLog.startTime2,
        existingLog.endTime2,
        existingLog.shiftType === "PARTIDO",
        existingLog.shiftType === "DESCANSO"
      );

      for (const newInt of newIntervals) {
        for (const existInt of existingIntervals) {
          if (doIntervalsOverlap(newInt, existInt)) {
            return NextResponse.json(
              {
                error:
                  "Error: El empleado ya tiene un turno registrado en este horario. No puede estar en dos sedes al mismo tiempo",
              },
              { status: 400 }
            );
          }
        }
      }
    }

    // Suma de todas las horas ya laboradas por el empleado en este día calendario
    const existingHoursToday = existingLogsForDay.reduce(
      (acc, log) => acc + log.hoursWorked,
      0
    );
    const totalDayHours =
      Math.round((existingHoursToday + calculation.hoursWorked) * 100) / 100;
    const totalDayOvertime = Math.max(
      0,
      Math.round(
        (totalDayHours - PAYROLL_CONSTANTS.STANDARD_SHIFT_HOURS) * 100
      ) / 100
    );

    if (totalDayOvertime > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS) {
      return NextResponse.json(
        {
          error: `Infracción legal: El empleado ya tiene ${existingHoursToday} horas registradas en esta fecha (${dateStr}). Al sumar este turno registraría un total de ${totalDayHours} horas en el día (${totalDayOvertime}h extras). El Código Sustantivo del Trabajo (Art. 22 Ley 50 de 1990) prohíbe terminantemente exceder 2 horas extras diarias (máximo 10 horas totales por día).`,
        },
        { status: 400 }
      );
    }

    // Resolver Sede de Trabajo: Si no se envía explícitamente, usar la sede principal del empleado
    let targetLocationId = locationId;
    if (!targetLocationId && employee.locationId) {
      targetLocationId = employee.locationId;
    }

    // Seguridad en Persona que Autoriza: Si la petición viene de un empleado, queda bloqueado estrictamente en el backend
    let finalAuthorizedBy = authorizedBy ? String(authorizedBy).trim() : "Gerencia / Coordinación Action Fitness";
    if (session.user.role === "EMPLOYEE") {
      finalAuthorizedBy = "Gerencia / Coordinación Action Fitness";
    }
    if (authorizedNovedad && isWeekendOrHoliday && shiftType === "PM") {
      if (!finalAuthorizedBy.includes("Novedad")) {
        finalAuthorizedBy = `${finalAuthorizedBy} [Novedad FDS Autorizada]`;
      }
    }

    const workLog = await prisma.workLog.create({
      data: {
        employeeId,
        locationId: targetLocationId || undefined,
        date: new Date(date),
        shiftType: shiftType as ShiftType,
        startTime1: s1,
        endTime1: e1,
        startTime2: s2,
        endTime2: e2,
        authorizedBy: finalAuthorizedBy,
        updatedBy: session.user.email || (session.user.role === "ADMIN" ? "admin@actionfitness.com" : null),
        hoursWorked: calculation.hoursWorked,
        isHoliday: resolvedIsHoliday,
        totalPayment: calculation.totalPayment,
      },
      include: {
        employee: {
          include: {
            location: true,
          },
        },
        location: true,
      },
    });

    return NextResponse.json(
      {
        workLog,
        calculation,
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        {
          error:
            "Error: Ya existe un turno registrado para este colaborador en esta fecha y horario de inicio.",
        },
        { status: 400 }
      );
    }
    console.error("Error creating work log:", error);
    return NextResponse.json(
      { error: "Error al guardar el registro de turno" },
      { status: 500 }
    );
  }
}
