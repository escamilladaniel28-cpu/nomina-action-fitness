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

    // 5. Verificar que el usuario Administrador esté activo y disponible
    const adminUser = await prisma.user.findUnique({
      where: { email: "admin@actionfitness.com" },
    });

    if (adminUser) {
      console.log(`🛡️  Administrador verificado: ${adminUser.email} (Estado: ${adminUser.status}, Rol: ${adminUser.role})`);
    } else {
      console.warn("⚠️  Advertencia: No se encontró el usuario admin@actionfitness.com.");
    }

    // 6. Verificar que las Sedes permanezcan intactas
    const locations = await prisma.location.findMany({
      orderBy: { name: "asc" },
    });
    console.log(`📍 Sedes disponibles en el sistema (${locations.length}):`);
    locations.forEach((l) => {
      console.log(`   • ${l.name} (Centro de Costos: ${l.costCenterCode})`);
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

// Ejecutar si se llama directamente
if (require.main === module) {
  resetDemoData();
}

export { resetDemoData };
