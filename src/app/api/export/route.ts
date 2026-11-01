import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generatePayrollExcelBuffer } from "@/lib/excel";

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get("employeeId");
    const month = searchParams.get("month") ? parseInt(searchParams.get("month")!, 10) : null;
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : null;
    const locationId = searchParams.get("locationId");

    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (locationId && locationId !== "ALL") where.locationId = locationId;

    let locationObj = null;
    if (locationId && locationId !== "ALL") {
      locationObj = await prisma.location.findUnique({ where: { id: locationId } });
    }

    let monthLabel = "General";
    if (month && year) {
      const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
      const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
      where.date = {
        gte: startDate,
        lte: endDate,
      };
      monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;
    }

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
      orderBy: { date: "asc" },
    });

    const locationPrefix = locationObj ? `${locationObj.name.toUpperCase()} (C.C. ${locationObj.costCenterCode})` : "TODAS LAS SEDES (BARRANQUILLA)";
    const buffer = generatePayrollExcelBuffer(workLogs as any, monthLabel, locationPrefix);

    const safeFilename = `${(locationObj?.name || "ACTION_FITNESS").replace(/\s+/g, "_")}_Trabajo_Suplementario_${monthLabel.replace(/\s+/g, "_")}.xlsx`;

    return new NextResponse(buffer as any, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error) {
    console.error("Error exporting to excel:", error);
    return NextResponse.json(
      { error: "Error al exportar a Excel" },
      { status: 500 }
    );
  }
}
