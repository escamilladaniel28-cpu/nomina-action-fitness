import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPeriodDateRange } from "@/lib/payroll-period-utils";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso no autorizado. Se requieren permisos de Administrador" },
        { status: 403 }
      );
    }

    const { id } = await params;

    // Buscar por ID o por periodCode (ej. "2026-10-Q1")
    const period = await prisma.payrollPeriod.findFirst({
      where: {
        OR: [{ id }, { periodCode: id }],
      },
    });

    if (!period) {
      return NextResponse.json(
        { error: `El período '${id}' no existe en la base de datos.` },
        { status: 404 }
      );
    }

    // Regla de negocio: Solo se puede pasar a PAGADA si el estado actual es CERRADA
    if (period.status !== "CERRADA") {
      return NextResponse.json(
        {
          error: `Transición de estado inválida: Solo se pueden marcar como PAGADA las quincenas en estado CERRADA. Estado actual: ${period.status}.`,
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const updatedPeriod = await prisma.payrollPeriod.update({
      where: { id: period.id },
      data: {
        status: "PAGADA",
        paidAt: now,
        paidByEmail: session.user.email || "admin@actionfitness.com",
      },
    });

    // Bloquear turnos de forma redundante para asegurar inmutabilidad total
    const { startDate, endDate } = getPeriodDateRange(
      period.year,
      period.month,
      period.periodType as "Q1" | "Q2"
    );

    await prisma.workLog.updateMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      data: {
        isClosed: true,
      },
    });

    return NextResponse.json({
      message: `Quincena ${period.periodCode} marcada como PAGADA e inmutable exitosamente.`,
      period: updatedPeriod,
    });
  } catch (error: any) {
    console.error("Error al marcar período como PAGADO:", error);
    return NextResponse.json(
      { error: "Error al actualizar el estado del período a PAGADA" },
      { status: 500 }
    );
  }
}
