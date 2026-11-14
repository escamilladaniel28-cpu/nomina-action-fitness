import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateDetailedShiftHours } from "@/lib/calculations";
import { isNextDayHolidayOrSunday } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
    const rawLocationId = searchParams.get("locationId");
    const rawRole = searchParams.get("role");
    const period = searchParams.get("period") || "ALL"; // "ALL" (mes completo), "Q1", "Q2"

    const locationId = rawLocationId?.trim();
    const role = rawRole?.trim();

    // Rango de fechas según el período (Mes completo, Q1: 1-15, Q2: 16-fin)
    const isQ1 = period === "Q1";
    const isQ2 = period === "Q2";
    const startDay = isQ2 ? 16 : 1;
    const endDay = isQ1 ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    // Resolver ID real de la sede si se envía nombre o UUID
    let targetLocId: string | null = null;
    if (locationId && locationId !== "ALL" && locationId !== "") {
      const foundLoc = await prisma.location.findFirst({
        where: {
          OR: [
            { id: locationId },
            { name: { equals: locationId, mode: "insensitive" } },
          ],
        },
      });
      targetLocId = foundLoc ? foundLoc.id : locationId;
    }

    const workLogsWhere: any = {
      date: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (targetLocId) {
      workLogsWhere.locationId = targetLocId;
    }

    const employeeWhere: any = {};
    if (role && role !== "ALL" && role !== "") {
      employeeWhere.role = role;
    }

    if (targetLocId) {
      employeeWhere.AND = [
        ...(employeeWhere.AND || []),
        {
          OR: [
            { locationId: targetLocId },
            {
              workLogs: {
                some: {
                  locationId: targetLocId,
                  date: { gte: startDate, lte: endDate },
                },
              },
            },
          ],
        },
      ];
    }

    // Consultamos los empleados con sus sedes, usuario y turnos
    const employees = await prisma.employee.findMany({
      where: employeeWhere,
      orderBy: { name: "asc" },
      include: {
        location: true,
        user: {
          select: {
            id: true,
            email: true,
            status: true,
            role: true,
            createdAt: true,
          },
        },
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

      let totalHoursWorked = 0;
      let totalOvertimeHours = 0;
      let totalHolidayHours = 0;
      let totalPayment = 0;

      for (const l of logs) {
        totalHoursWorked += l.hoursWorked;
        totalPayment += l.totalPayment;

        const isNextDayHoliday = isNextDayHolidayOrSunday(l.date);
        const breakdown = calculateDetailedShiftHours(
          l.startTime1,
          l.endTime1,
          l.shiftType === "PARTIDO" ? l.startTime2 : null,
          l.shiftType === "PARTIDO" ? l.endTime2 : null,
          Boolean(l.isHoliday),
          isNextDayHoliday
        );

        const shiftOvertime =
          (breakdown.extraDayHours || 0) +
          (breakdown.extraNightHours || 0) +
          (breakdown.extraHolidayDayHours || 0) +
          (breakdown.extraHolidayNightHours || 0);

        totalOvertimeHours += shiftOvertime;

        const shiftHoliday =
          (breakdown.holidayDayHours || 0) +
          (breakdown.holidayNightHours || 0) +
          (breakdown.extraHolidayDayHours || 0) +
          (breakdown.extraHolidayNightHours || 0);

        totalHolidayHours += shiftHoliday;
      }

      return {
        employee: {
          id: emp.id,
          name: emp.name,
          documentNumber: emp.documentNumber,
          role: emp.role,
          baseSalary: emp.baseSalary,
          isActive: emp.isActive,
          locationId: emp.locationId,
          location: emp.location,
          email: emp.user?.email || null,
          user: emp.user,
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
      role: role || "ALL",
      period,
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
