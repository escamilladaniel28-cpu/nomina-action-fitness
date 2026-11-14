import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateShiftWithTimes } from "@/lib/calculations";
import { isPeriodClosedForDate } from "@/lib/payroll-period-utils";
import { logAudit } from "@/lib/audit";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;

    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA:
    const periodCheck = await isPeriodClosedForDate(workLog.date, prisma);
    if (workLog.isClosed || periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: Este turno pertenece a la quincena ${periodCheck.periodCode}, la cual ya ha sido CERRADA y PAGADA (Cerrada por ${periodCheck.closedByEmail || "Gerencia"}). No puede ser eliminado.`,
        },
        { status: 403 }
      );
    }

    // Si es un empleado, solo puede eliminar sus propios registros
    if (session.user.role === "EMPLOYEE" && workLog.employeeId !== session.user.employeeId) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar registros de otros empleados" },
        { status: 403 }
      );
    }

    await prisma.workLog.delete({
      where: { id },
    });

    await logAudit({
      userId: session.user.email,
      action: "DELETE_WORKLOG",
      resource: `WorkLog:${id}`,
      oldValues: {
        employeeId: workLog.employeeId,
        date: workLog.date,
        shiftType: workLog.shiftType,
        hoursWorked: workLog.hoursWorked,
        totalPayment: workLog.totalPayment,
      },
      ipAddress: request.headers.get("x-forwarded-for") || null,
    });

    return NextResponse.json({ message: "Registro eliminado con éxito" });
  } catch (error) {
    console.error("Error deleting work log:", error);
    return NextResponse.json(
      { error: "Error al eliminar el registro" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;
    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA
    const periodCheck = await isPeriodClosedForDate(workLog.date, prisma);
    if (workLog.isClosed || periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: Este turno pertenece a la quincena ${periodCheck.periodCode}, la cual ya ha sido CERRADA y PAGADA por la Gerencia. No se permiten modificaciones.`,
        },
        { status: 403 }
      );
    }

    // Seguridad: Solo el Administrador o Gerencia puede modificar turnos registrados
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado: Solo el Administrador o Gerencia puede modificar turnos ya registrados" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      shiftType = workLog.shiftType,
      startTime1 = workLog.startTime1,
      endTime1 = workLog.endTime1,
      startTime2 = workLog.startTime2,
      endTime2 = workLog.endTime2,
      locationId = workLog.locationId,
    } = body;

    const employee = await prisma.employee.findUnique({
      where: { id: workLog.employeeId },
    });

    if (!employee) {
      return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
    }

    const isDescanso = shiftType === "DESCANSO";
    const s1 = isDescanso ? "00:00" : (startTime1 || "00:00");
    const e1 = isDescanso ? "00:00" : (endTime1 || "00:00");
    const s2 = isDescanso ? null : (shiftType === "PARTIDO" ? startTime2 : null);
    const e2 = isDescanso ? null : (shiftType === "PARTIDO" ? endTime2 : null);

    const calculation = calculateShiftWithTimes(
      employee.baseSalary,
      s1,
      e1,
      s2,
      e2,
      workLog.isHoliday
    );

    const updated = await prisma.workLog.update({
      where: { id },
      data: {
        shiftType: shiftType as any,
        startTime1: s1,
        endTime1: e1,
        startTime2: s2,
        endTime2: e2,
        locationId: locationId || null,
        hoursWorked: calculation.hoursWorked,
        totalPayment: calculation.totalPayment,
        updatedBy: session.user.email || "admin@actionfitness.com",
      },
      include: {
        employee: {
          include: {
            location: true,
          },
        },
        location: true,
      },
    });

    await logAudit({
      userId: session.user.email,
      action: "UPDATE_WORKLOG",
      resource: `WorkLog:${id}`,
      oldValues: {
        shiftType: workLog.shiftType,
        startTime1: workLog.startTime1,
        endTime1: workLog.endTime1,
        startTime2: workLog.startTime2,
        endTime2: workLog.endTime2,
        locationId: workLog.locationId,
        hoursWorked: workLog.hoursWorked,
        totalPayment: workLog.totalPayment,
      },
      newValues: {
        shiftType: updated.shiftType,
        startTime1: updated.startTime1,
        endTime1: updated.endTime1,
        startTime2: updated.startTime2,
        endTime2: updated.endTime2,
        locationId: updated.locationId,
        hoursWorked: updated.hoursWorked,
        totalPayment: updated.totalPayment,
      },
      ipAddress: request.headers.get("x-forwarded-for") || null,
    });

    return NextResponse.json({
      success: true,
      message: "Turno actualizado exitosamente",
      workLog: updated,
      calculation,
    });
  } catch (error) {
    console.error("Error updating work log:", error);
    return NextResponse.json(
      { error: "Error al actualizar el registro de turno" },
      { status: 500 }
    );
  }
}
