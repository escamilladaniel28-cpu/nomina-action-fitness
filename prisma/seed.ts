import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando siembra de base de datos (Seed)...");

  // 1. Sedes Oficiales de Barranquilla
  const locations = [
    { name: "Plaza Campestre", costCenterCode: "075" },
    { name: "CC Viva", costCenterCode: "046" },
    { name: "Altos Prado", costCenterCode: "062" },
    { name: "Calle 77", costCenterCode: "077" },
  ];

  for (const loc of locations) {
    const l = await prisma.location.upsert({
      where: { name: loc.name },
      update: { costCenterCode: loc.costCenterCode },
      create: {
        name: loc.name,
        costCenterCode: loc.costCenterCode,
      },
    });
    console.log(`  📍 Sede verificada: ${l.name} (Centro de Costos: ${l.costCenterCode})`);
  }

  // 2. Administrador General
  const adminEmail = "admin@actionfitness.com";
  const hashedAdminPassword = await bcrypt.hash("admin123", 10);
  const hashedAdminPin = await bcrypt.hash("2828", 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: "ADMIN",
      status: "ACTIVE",
      securityPin: hashedAdminPin,
    },
    create: {
      email: adminEmail,
      password: hashedAdminPassword,
      securityPin: hashedAdminPin,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  console.log(`  🛡️ Administrador General verificado: ${admin.email} (PIN: 2828)`);

  // 3. Asignar sede predeterminada CC Viva a empleados sin sede
  const defaultLoc = await prisma.location.findUnique({ where: { name: "CC Viva" } });
  if (defaultLoc) {
    await prisma.employee.updateMany({
      where: { locationId: null },
      data: { locationId: defaultLoc.id },
    });
    await prisma.workLog.updateMany({
      where: { locationId: null },
      data: { locationId: defaultLoc.id },
    });
  }

  console.log("✅ Siembra de base de datos finalizada exitosamente.");
}

main()
  .catch((e) => {
    console.error("❌ Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
