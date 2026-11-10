import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * SCRIPT DE RESET POST-DEMO ACTION FITNESS
 * --------------------------------------------------------------------------
 * Este script se ejecutará ÚNICAMENTE después de la presentación con la Gerente.
 * 
 * Acciones:
 * 1. Elimina todos los turnos registrados (WorkLog).
 * 2. Elimina todos los usuarios de empleados de prueba, PRESERVANDO a admin@actionfitness.com.
 * 3. Elimina todos los empleados de prueba (Employee).
 * 4. Desvincula employeeId del usuario Administrador.
 * 5. Mantiene intactas las 4 Sedes Oficiales de Barranquilla (Location).
 * 
 * Uso:
 *   npx tsx prisma/reset-demo.ts
 */

async function resetDemoData() {
  console.log("\n============================================================");
  console.log("   ACTION FITNESS • RESET DE BASE DE DATOS (POST-DEMO)");
  console.log("============================================================\n");

  try {
    // 1. Borrar todos los WorkLogs (turnos registrados)
    const deletedWorkLogs = await prisma.workLog.deleteMany({});
    console.log(`🗑️  Turnos (WorkLog) eliminados: ${deletedWorkLogs.count}`);

    // 1b. Borrar periodos de nómina de prueba (PayrollPeriod)
    const deletedPeriods = await prisma.payrollPeriod.deleteMany({});
    console.log(`📅 Periodos de nómina (PayrollPeriod) eliminados: ${deletedPeriods.count}`);

    // 2. Desvincular employeeId del usuario Administrador
    await prisma.user.updateMany({
      where: { email: "admin@actionfitness.com" },
      data: { employeeId: null },
    });
    console.log("🔗 Desvinculación de empleado en usuario Administrador: OK");

    // 3. Borrar todos los usuarios asociados a empleados (dejando intacto al Administrador)
    const deletedUsers = await prisma.user.deleteMany({
      where: {
        email: {
          not: "admin@actionfitness.com",
        },
      },
    });
    console.log(`👤 Usuarios de prueba (User) eliminados: ${deletedUsers.count}`);

    // 4. Borrar todos los empleados de prueba (Employee)
    const deletedEmployees = await prisma.employee.deleteMany({});
    console.log(`🏋️  Empleados de prueba (Employee) eliminados: ${deletedEmployees.count}`);

    // 5. Asegurar las 4 Sedes Oficiales de Barranquilla
    const officialLocations = [
      { name: "Plaza Campestre", costCenterCode: "075" },
      { name: "CC Viva", costCenterCode: "046" },
      { name: "Altos Prado", costCenterCode: "062" },
      { name: "Calle 77", costCenterCode: "077" },
    ];

    for (const loc of officialLocations) {
      await prisma.location.upsert({
        where: { name: loc.name },
        update: { costCenterCode: loc.costCenterCode },
        create: {
          name: loc.name,
          costCenterCode: loc.costCenterCode,
        },
      });
    }

    // 6. Verificar conteos finales en base de datos
    const totalWorkLogs = await prisma.workLog.count();
    const totalEmployees = await prisma.employee.count();
    const totalUsers = await prisma.user.count();
    const totalLocations = await prisma.location.count();
    const adminUser = await prisma.user.findUnique({
      where: { email: "admin@actionfitness.com" },
    });

    console.log("\n--- REPORTE DE AUDITORÍA FINAL ---");
    console.log(`• Turnos registrados: ${totalWorkLogs}`);
    console.log(`• Empleados en nómina: ${totalEmployees}`);
    console.log(`• Usuarios en sistema: ${totalUsers} (Admin: ${adminUser?.email || "NO ENCONTRADO"})`);
    console.log(`• Sedes oficiales activas: ${totalLocations}`);

    // 7. Listar Sedes
    const locations = await prisma.location.findMany({
      orderBy: { name: "asc" },
    });
    locations.forEach((l) => {
      console.log(`   📍 ${l.name} (Centro de Costos: ${l.costCenterCode})`);
    });

    console.log("\n============================================================");
    console.log("✅ SISTEMA 100% LIMPIO Y LISTO PARA REGISTRO REAL DE NÓMINA");
    console.log("============================================================\n");
  } catch (error) {
    console.error("❌ Error durante el reseteo de la base de datos:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Ejecutar directamente
resetDemoData().catch((e) => {
  console.error("❌ Error no controlado:", e);
  process.exit(1);
});

export { resetDemoData };
