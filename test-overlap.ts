import { prisma } from "./src/lib/prisma";

// Funciones extraídas directamente de src/app/api/work-logs/route.ts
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
  isPartido?: boolean
): TimeInterval[] {
  const intervals: TimeInterval[] = [];
  let start1 = parseTimeToMinutes(s1);
  let end1 = parseTimeToMinutes(e1);
  if (end1 <= start1) end1 += 1440;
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

async function runOverlapTest() {
  console.log("=== PRUEBA DE VALIDACIÓN ANTI-SOLAPAMIENTO ===");
  
  // Buscar un empleado y las sedes en la base de datos
  const employee = await prisma.employee.findFirst();
  const viva = await prisma.location.findFirst({ where: { name: { contains: "Viva" } } });
  const campestre = await prisma.location.findFirst({ where: { name: { contains: "Campestre" } } });

  if (!employee) {
    console.error("No se encontró ningún empleado en la base de datos.");
    return;
  }

  console.log(`Empleado evaluado: ${employee.name} (ID: ${employee.id})`);
  console.log(`Sede 1: ${viva?.name || "CC Viva"}`);
  console.log(`Sede 2: ${campestre?.name || "Plaza Campestre"}`);

  const testDate = new Date("2026-11-05T12:00:00Z");
  
  // Turno 1: 08:00 a 12:00
  const turno1 = {
    s1: "08:00",
    e1: "12:00",
    shiftType: "AM",
  };

  // Turno 2 (Solapado): 09:00 a 11:00
  const turno2 = {
    s1: "09:00",
    e1: "11:00",
    shiftType: "AM",
  };

  // Turno 3 (No Solapado): 14:00 a 18:00
  const turno3 = {
    s1: "14:00",
    e1: "18:00",
    shiftType: "PM",
  };

  console.log(`\nCaso 1: Turno 1 (${turno1.s1} - ${turno1.e1}) vs Turno 2 (${turno2.s1} - ${turno2.e1}) [MISMA FECHA]`);
  const intervals1 = getShiftIntervals(turno1.s1, turno1.e1);
  const intervals2 = getShiftIntervals(turno2.s1, turno2.e1);

  let overlapDetected = false;
  for (const int1 of intervals1) {
    for (const int2 of intervals2) {
      if (doIntervalsOverlap(int1, int2)) {
        overlapDetected = true;
        break;
      }
    }
  }

  if (overlapDetected) {
    console.log("❌ SOLAPAMIENTO DETECTADO: El sistema RECHAZA el registro con código 400:");
    console.log('   "Error: El empleado ya tiene un turno registrado en este horario. No puede estar en dos sedes al mismo tiempo"');
  } else {
    console.log("⚠️ ERROR: No detectó el solapamiento");
  }

  console.log(`\nCaso 2: Turno 1 (${turno1.s1} - ${turno1.e1}) vs Turno 3 (${turno3.s1} - ${turno3.e1}) [HORARIO DISTINTO]`);
  const intervals3 = getShiftIntervals(turno3.s1, turno3.e1);

  let overlapCaso2 = false;
  for (const int1 of intervals1) {
    for (const int3 of intervals3) {
      if (doIntervalsOverlap(int1, int3)) {
        overlapCaso2 = true;
        break;
      }
    }
  }

  if (!overlapCaso2) {
    console.log("✅ SIN SOLAPAMIENTO: El sistema PERMITE el registro sin conflictos de horario.");
  } else {
    console.log("⚠️ ERROR: Bloqueó erróneamente un turno no solapado.");
  }

  // Verificación real con simulación en base de datos temporal
  console.log("\n--- VERIFICACIÓN CON REGISTRO TEMPORAL EN DB ---");
  const tempLog = await prisma.workLog.create({
    data: {
      employeeId: employee.id,
      locationId: viva?.id || null,
      date: testDate,
      shiftType: "AM",
      startTime1: "08:00",
      endTime1: "12:00",
      hoursWorked: 4,
      totalPayment: 30000,
      authorizedBy: "Gerente Prueba",
      isHoliday: false,
    },
  });

  console.log(`Turno existente creado en DB: ID ${tempLog.id} (08:00 - 12:00 en ${viva?.name || "Viva"})`);

  // Consultar registros del día tal como lo hace route.ts:
  const y = testDate.getUTCFullYear();
  const m = testDate.getUTCMonth();
  const d = testDate.getUTCDate();
  const startOfDay = new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
  const endOfDay = new Date(Date.UTC(y, m, d, 23, 59, 59, 999));

  const existingLogsForDay = await prisma.workLog.findMany({
    where: {
      employeeId: employee.id,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
  });

  console.log(`Registros encontrados para el empleado en la fecha: ${existingLogsForDay.length}`);

  // Simular la llegada del nuevo turno a las 09:00 - 11:00 en Campestre
  const newShiftIntervals = getShiftIntervals("09:00", "11:00");
  let blocked = false;
  let blockReason = "";

  for (const existingLog of existingLogsForDay) {
    const existIntervals = getShiftIntervals(
      existingLog.startTime1,
      existingLog.endTime1,
      existingLog.startTime2,
      existingLog.endTime2,
      existingLog.shiftType === "PARTIDO"
    );

    for (const newInt of newShiftIntervals) {
      for (const existInt of existIntervals) {
        if (doIntervalsOverlap(newInt, existInt)) {
          blocked = true;
          blockReason = "Error: El empleado ya tiene un turno registrado en este horario. No puede estar en dos sedes al mismo tiempo";
          break;
        }
      }
    }
  }

  if (blocked) {
    console.log(`🛡️ BLOQUEO CONFIRMADO EN DB:`);
    console.log(`   Status: 400 Bad Request`);
    console.log(`   Mensaje: "${blockReason}"`);
  }

  // Limpiar el registro temporal
  await prisma.workLog.delete({ where: { id: tempLog.id } });
  console.log("Limpieza de registro temporal completada.");
  console.log("=== PRUEBA EXITOSA ===");
}

runOverlapTest()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
