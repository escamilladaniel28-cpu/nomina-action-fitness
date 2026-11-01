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

  const defaultLoc = await prisma.location.findUnique({ where: { name: "CC Viva" } });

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

  // 3. Empleado Coach y Usuario
  const employeePassword = await bcrypt.hash("empleado123", 10);

  let coach = await prisma.employee.findFirst({
    where: { documentNumber: "1127595941" },
  });

  if (!coach) {
    coach = await prisma.employee.create({
      data: {
        name: "Milton Daniel Escamilla",
        documentNumber: "1127595941",
        role: "COACH",
        baseSalary: 1750905,
        locationId: defaultLoc?.id || null,
        isActive: true,
      },
    });
  } else {
    coach = await prisma.employee.update({
      where: { id: coach.id },
      data: {
        locationId: defaultLoc?.id || null,
        isActive: true,
      },
    });
  }

  const coachUser = await prisma.user.upsert({
    where: { email: "coach.juan@actionfitness.com" },
    update: {
      role: "EMPLOYEE",
      status: "ACTIVE",
      employeeId: coach.id,
      password: employeePassword,
    },
    create: {
      email: "coach.juan@actionfitness.com",
      password: employeePassword,
      role: "EMPLOYEE",
      status: "ACTIVE",
      employeeId: coach.id,
    },
  });

  console.log(`  🏋️ Coach verificado: ${coach.name} | C.C. ${coach.documentNumber} | Usuario: ${coachUser.email}`);

  // 4. Empleada Aseadora y Usuario
  let aseador = await prisma.employee.findFirst({
    where: { documentNumber: "1140892341" },
  });

  if (!aseador) {
    aseador = await prisma.employee.create({
      data: {
        name: "María Elena Gómez",
        documentNumber: "1140892341",
        role: "ASEADOR",
        baseSalary: 1600000,
        locationId: defaultLoc?.id || null,
        isActive: true,
      },
    });
  } else {
    aseador = await prisma.employee.update({
      where: { id: aseador.id },
      data: {
        locationId: defaultLoc?.id || null,
        isActive: true,
      },
    });
  }

  const aseoUser = await prisma.user.upsert({
    where: { email: "aseo.maria@actionfitness.com" },
    update: {
      role: "EMPLOYEE",
      status: "ACTIVE",
      employeeId: aseador.id,
      password: employeePassword,
    },
    create: {
      email: "aseo.maria@actionfitness.com",
      password: employeePassword,
      role: "EMPLOYEE",
      status: "ACTIVE",
      employeeId: aseador.id,
    },
  });

  console.log(`  🧹 Aseador verificado: ${aseador.name} | C.C. ${aseador.documentNumber} | Usuario: ${aseoUser.email}`);

  // 5. Asignar sede a cualquier registro huérfano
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
