import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generatePayrollExcelBuffer } from "@/lib/excel";

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "No autorizado. Inicia sesión para exportar registros" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const paramEmployeeId = searchParams.get("employeeId");
    const month = searchParams.get("month") ? parseInt(searchParams.get("month")!, 10) : null;
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : null;
    const locationId = searchParams.get("locationId");
    const period = searchParams.get("period"); // "ALL", "Q1", "Q2"

    // REGLA DE SEGURIDAD ESTRICTA:
    // Si el usuario tiene rol EMPLOYEE, se ignora cualquier employeeId enviado en la URL
    // y se fuerza de forma obligatoria su propio employeeId.
    let targetEmployeeId = paramEmployeeId;
    let employeeData = null;

    if (session.user.role === "EMPLOYEE") {
      if (!session.user.employeeId) {
        return NextResponse.json(
          { error: "Tu usuario no está vinculado a un perfil de empleado" },
          { status: 403 }
        );
      }
      targetEmployeeId = session.user.employeeId;
      employeeData = await prisma.employee.findUnique({
        where: { id: session.user.employeeId },
        include: { location: true },
      });
    }

    const where: any = {};
    if (targetEmployeeId) {
      where.employeeId = targetEmployeeId;
    }
    if (locationId && locationId !== "ALL" && session.user.role === "ADMIN") {
      where.locationId = locationId;
    }

    let locationObj = null;
    if (locationId && locationId !== "ALL") {
      locationObj = await prisma.location.findUnique({ where: { id: locationId } });
    }

    let monthLabel = "General";
    if (month && year) {
      const isQ1 = period === "Q1";
      const isQ2 = period === "Q2";
      const startDay = isQ2 ? 16 : 1;
      const endDay = isQ1 ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

      const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
      const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));
      where.date = {
        gte: startDate,
        lte: endDate,
      };
      monthLabel = isQ1
        ? `Quincena 1 (${MONTH_NAMES[month - 1]} ${year})`
        : isQ2
        ? `Quincena 2 (${MONTH_NAMES[month - 1]} ${year})`
        : `${MONTH_NAMES[month - 1]} ${year}`;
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

    let locationPrefix = locationObj
      ? `${locationObj.name.toUpperCase()} (C.C. ${locationObj.costCenterCode})`
      : "TODAS LAS SEDES (BARRANQUILLA)";

    let safeFilename = `${(locationObj?.name || "ACTION_FITNESS").replace(/\s+/g, "_")}_Trabajo_Suplementario_${monthLabel.replace(/\s+/g, "_")}.xlsx`;

    if (session.user.role === "EMPLOYEE" && employeeData) {
      locationPrefix = `${employeeData.name.toUpperCase()} - ${employeeData.location?.name || "ACTION FITNESS"}`;
      safeFilename = `Planilla_${employeeData.name.replace(/\s+/g, "_")}_${monthLabel.replace(/\s+/g, "_")}.xlsx`;
    }

    const elaboratedBy = session.user.name || "Angelica muñoz";
    const buffer = generatePayrollExcelBuffer(workLogs as any, monthLabel, locationPrefix, elaboratedBy);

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
