import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const now = new Date();
    const year = parseInt(searchParams.get("year") || String(now.getFullYear()), 10);
    const month = parseInt(searchParams.get("month") || String(now.getMonth() + 1), 10); // 1-12
    const locationId = searchParams.get("locationId");

    // Rango de fechas para el mes seleccionado en UTC
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const workLogsWhere: any = {
      date: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (locationId && locationId !== "ALL") {
      workLogsWhere.locationId = locationId;
    }

    const employeeWhere: any = {};
    if (locationId && locationId !== "ALL") {
      employeeWhere.OR = [
        { locationId: locationId },
        { workLogs: { some: { locationId: locationId, date: { gte: startDate, lte: endDate } } } },
      ];
    }

    // Consultamos los empleados con sus sedes y turnos
    const employees = await prisma.employee.findMany({
      where: employeeWhere,
      orderBy: { name: "asc" },
      include: {
        location: true,
        workLogs: {
          where: workLogsWhere,
          include: {
            location: true,
          },
          orderBy: { date: "asc" },
        },
      },
    });

    const consolidated = employees.map((emp) => {
      const logs = emp.workLogs;

      const totalHoursWorked = logs.reduce((acc, l) => acc + l.hoursWorked, 0);
      const totalOvertimeHours = logs.reduce((acc, l) => acc + Math.max(0, l.hoursWorked - 8), 0);
      const totalHolidayHours = logs
        .filter((l) => l.isHoliday)
        .reduce((acc, l) => acc + l.hoursWorked, 0);
      const totalPayment = logs.reduce((acc, l) => acc + l.totalPayment, 0);

      return {
        employee: {
          id: emp.id,
          name: emp.name,
          documentNumber: emp.documentNumber,
          role: emp.role,
          baseSalary: emp.baseSalary,
          locationId: emp.locationId,
          location: emp.location,
        },
        metrics: {
          totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
          totalOvertimeHours: Math.round(totalOvertimeHours * 100) / 100,
          totalHolidayHours: Math.round(totalHolidayHours * 100) / 100,
          totalPayment: Math.round(totalPayment),
          shiftsCount: logs.length,
        },
        workLogs: logs,
      };
    });

    return NextResponse.json({
      year,
      month,
      locationId: locationId || "ALL",
      consolidated,
    });
  } catch (error) {
    console.error("Error fetching consolidated admin data:", error);
    return NextResponse.json(
      { error: "Error al consultar la información consolidada" },
      { status: 500 }
    );
  }
}
