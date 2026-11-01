import { prisma } from "@/lib/prisma";
import { ACTION_FITNESS_LOCATIONS } from "@/lib/constants";

export async function ensureLocationsSeeded() {
  for (const loc of ACTION_FITNESS_LOCATIONS) {
    await prisma.location.upsert({
      where: { name: loc.name },
      update: { costCenterCode: loc.costCenterCode },
      create: {
        name: loc.name,
        costCenterCode: loc.costCenterCode,
      },
    });
  }

  // Sede predeterminada: CC Viva (046)
  const defaultLoc = await prisma.location.findUnique({
    where: { name: "CC Viva" },
  });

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
}
