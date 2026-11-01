import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLocationsSeeded } from "@/lib/seed-locations";

export async function GET() {
  try {
    // Asegurar que las 4 sedes de Barranquilla estén sembradas en la DB
    await ensureLocationsSeeded();

    const locations = await prisma.location.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            employees: true,
            workLogs: true,
          },
        },
      },
    });

    return NextResponse.json(locations);
  } catch (error) {
    console.error("Error al obtener sedes:", error);
    return NextResponse.json(
      { error: "Error al consultar las sedes" },
      { status: 500 }
    );
  }
}
