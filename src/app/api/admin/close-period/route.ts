import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPeriodDateRange } from "@/lib/payroll-period-utils";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso no autorizado. Se requiere rol ADMIN" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const now = new Date();
    const year = parseInt(searchParams.get("year") || String(now.getFullYear()));
    const month = parseInt(searchParams.get("month") || String(now.getMonth() + 1));
    const periodTypeParam = searchParams.get("periodType") || "Q1";
    const periodType = periodTypeParam === "Q2" || periodTypeParam === "QUINCENA_2" ? "Q2" : "Q1";

    const periodCode = `${year}-${String(month).padStart(2, "0")}-${periodType}`;

    // Buscar o verificar registro en PayrollPeriod
    const periodRecord = await prisma.payrollPeriod.findUnique({
      where: { periodCode },
      include: {
        closedBy: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    const { startDate, endDate } = getPeriodDateRange(year, month, periodType);

    const [totalLogs, totalPaymentAgg] = await Promise.all([
      prisma.workLog.count({
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
      prisma.workLog.aggregate({
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          totalPayment: true,
        },
      }),
    ]);

    const isClosed = periodRecord?.status === "CERRADA";

    return NextResponse.json({
      periodCode,
      year,
      month,
      periodType,
      status: isClosed ? "CERRADA" : "EN_CURSO",
      isClosed,
      closedAt: periodRecord?.closedAt || null,
      closedById: periodRecord?.closedById || null,
      closedByEmail: periodRecord?.closedByEmail || periodRecord?.closedBy?.email || null,
      notes: periodRecord?.notes || null,
      totalLogs: periodRecord?.shiftsCount ?? totalLogs,
      totalPayment: periodRecord?.totalAmount ?? (totalPaymentAgg._sum.totalPayment || 0),
    });
  } catch (error) {
    console.error("Error al consultar estado de quincena:", error);
    return NextResponse.json({ error: "Error al verificar el estado de la quincena" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso no autorizado. Se requiere rol ADMIN" }, { status: 403 });
    }

    const body = await request.json();
    const { year, month, periodType: rawPeriodType, action = "CLOSE", notes } = body;

    if (!year || !month || !rawPeriodType) {
      return NextResponse.json({ error: "Año, mes y período son requeridos" }, { status: 400 });
    }

    const periodType = rawPeriodType === "Q2" || rawPeriodType === "QUINCENA_2" ? "Q2" : "Q1";
    const periodCode = `${year}-${String(month).padStart(2, "0")}-${periodType}`;
    const isClosing = action === "CLOSE";

    const { startDate, endDate, startDay, endDay } = getPeriodDateRange(year, month, periodType);

    // Calcular snapshots en caso de cierre
    const [totalLogs, totalPaymentAgg] = await Promise.all([
      prisma.workLog.count({
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
      prisma.workLog.aggregate({
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          totalPayment: true,
        },
      }),
    ]);

    const userEmail = session.user.email || "admin@actionfitness.com";

    // 1. Actualizar o crear registro en PayrollPeriod
    const updatedPeriod = await prisma.payrollPeriod.upsert({
      where: { periodCode },
      create: {
        periodCode,
        year: Number(year),
        month: Number(month),
        periodType,
        status: isClosing ? "CERRADA" : "EN_CURSO",
        closedAt: isClosing ? new Date() : null,
        closedById: isClosing ? session.user.id || null : null,
        closedByEmail: isClosing ? userEmail : null,
        notes: notes || (isClosing ? "Cierre formal de nómina contable" : "Reapertura de quincena"),
        totalAmount: totalPaymentAgg._sum.totalPayment || 0,
        shiftsCount: totalLogs,
      },
      update: {
        status: isClosing ? "CERRADA" : "EN_CURSO",
        closedAt: isClosing ? new Date() : null,
        closedById: isClosing ? session.user.id || null : null,
        closedByEmail: isClosing ? userEmail : null,
        notes: notes || (isClosing ? "Cierre formal de nómina contable" : "Reapertura de quincena"),
        totalAmount: totalPaymentAgg._sum.totalPayment || 0,
        shiftsCount: totalLogs,
      },
    });

    // 2. Marcar/desmarcar todos los WorkLogs de ese rango de fechas
    await prisma.workLog.updateMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      data: {
        isClosed: isClosing,
      },
    });

    const quincenaLabel = `${periodType === "Q1" ? "Quincena 1 (01 al 15)" : `Quincena 2 (16 al ${endDay})`} de ${month}/${year}`;

    return NextResponse.json({
      success: true,
      period: updatedPeriod,
      message: isClosing
        ? `La ${quincenaLabel} ha sido CERRADA y BLOQUEADA exitosamente por ${userEmail}. No se permitirán modificaciones.`
        : `La ${quincenaLabel} ha sido REABIERTA para edición.`,
    });
  } catch (error) {
    console.error("Error al procesar cierre de quincena:", error);
    return NextResponse.json({ error: "Error al procesar el cierre de la quincena" }, { status: 500 });
  }
}
