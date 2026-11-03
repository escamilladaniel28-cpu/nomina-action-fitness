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

    const isClosed = periodRecord?.status === "CERRADA" || periodRecord?.status === "PAGADA";
    const isPaid = periodRecord?.status === "PAGADA";

    return NextResponse.json({
      id: periodRecord?.id || null,
      periodCode,
      year,
      month,
      periodType,
      status: periodRecord?.status || "EN_CURSO",
      isClosed,
      isPaid,
      closedAt: periodRecord?.closedAt || null,
      closedById: periodRecord?.closedById || null,
      closedByEmail: periodRecord?.closedByEmail || periodRecord?.closedBy?.email || null,
      reopenedAt: periodRecord?.reopenedAt || null,
      reopenedByEmail: periodRecord?.reopenedByEmail || null,
      paidAt: periodRecord?.paidAt || null,
      paidByEmail: periodRecord?.paidByEmail || null,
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
    const userEmail = session.user.email || "admin@actionfitness.com";

    const { startDate, endDate, startDay, endDay } = getPeriodDateRange(year, month, periodType);
    const quincenaLabel = `${periodType === "Q1" ? "Quincena 1 (01 al 15)" : `Quincena 2 (16 al ${endDay})`} de ${month}/${year}`;

    // Consultar estado existente
    const existing = await prisma.payrollPeriod.findUnique({
      where: { periodCode },
    });

    if (action === "REOPEN") {
      if (existing?.status === "PAGADA") {
        return NextResponse.json(
          {
            error: `La quincena ${periodCode} ya está en estado PAGADA y es inmutable. Solo se puede reabrir desde el estado CERRADA.`,
          },
          { status: 400 }
        );
      }
      if (existing?.status !== "CERRADA") {
        return NextResponse.json(
          {
            error: `Solo se pueden reabrir quincenas en estado CERRADA. Estado actual: ${existing?.status || "EN_CURSO"}.`,
          },
          { status: 400 }
        );
      }

      const updatedPeriod = await prisma.payrollPeriod.update({
        where: { periodCode },
        data: {
          status: "EN_CURSO",
          reopenedAt: new Date(),
          reopenedByEmail: userEmail,
          notes: notes || "Reapertura de quincena para ajustes",
        },
      });

      await prisma.workLog.updateMany({
        where: {
          date: { gte: startDate, lte: endDate },
        },
        data: { isClosed: false },
      });

      return NextResponse.json({
        success: true,
        period: updatedPeriod,
        message: `La ${quincenaLabel} ha sido REABIERTA exitosamente por ${userEmail}.`,
      });
    }

    if (action === "PAY") {
      if (!existing || existing.status !== "CERRADA") {
        return NextResponse.json(
          {
            error: `Solo se pueden marcar como pagadas las quincenas en estado CERRADA. Estado actual: ${existing?.status || "EN_CURSO"}.`,
          },
          { status: 400 }
        );
      }

      const updatedPeriod = await prisma.payrollPeriod.update({
        where: { periodCode },
        data: {
          status: "PAGADA",
          paidAt: new Date(),
          paidByEmail: userEmail,
        },
      });

      await prisma.workLog.updateMany({
        where: {
          date: { gte: startDate, lte: endDate },
        },
        data: { isClosed: true },
      });

      return NextResponse.json({
        success: true,
        period: updatedPeriod,
        message: `La ${quincenaLabel} ha sido marcada como PAGADA e inmutable exitosamente por ${userEmail}.`,
      });
    }

    // Acción CLOSE (Cierre de quincena)
    if (existing?.status === "PAGADA") {
      return NextResponse.json(
        {
          error: `La quincena ${periodCode} ya ha sido PAGADA y es inmutable.`,
        },
        { status: 400 }
      );
    }

    // Calcular snapshots para el cierre
    const [totalLogs, totalPaymentAgg] = await Promise.all([
      prisma.workLog.count({
        where: {
          date: { gte: startDate, lte: endDate },
        },
      }),
      prisma.workLog.aggregate({
        where: {
          date: { gte: startDate, lte: endDate },
        },
        _sum: {
          totalPayment: true,
        },
      }),
    ]);

    const updatedPeriod = await prisma.payrollPeriod.upsert({
      where: { periodCode },
      create: {
        periodCode,
        year: Number(year),
        month: Number(month),
        periodType,
        status: "CERRADA",
        closedAt: new Date(),
        closedById: session.user.id || null,
        closedByEmail: userEmail,
        notes: notes || "Cierre formal de nómina contable",
        totalAmount: totalPaymentAgg._sum.totalPayment || 0,
        shiftsCount: totalLogs,
      },
      update: {
        status: "CERRADA",
        closedAt: new Date(),
        closedById: session.user.id || null,
        closedByEmail: userEmail,
        notes: notes || "Cierre formal de nómina contable",
        totalAmount: totalPaymentAgg._sum.totalPayment || 0,
        shiftsCount: totalLogs,
      },
    });

    await prisma.workLog.updateMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      data: { isClosed: true },
    });

    return NextResponse.json({
      success: true,
      period: updatedPeriod,
      message: `La ${quincenaLabel} ha sido CERRADA y BLOQUEADA exitosamente por ${userEmail}. No se permitirán modificaciones.`,
    });
  } catch (error) {
    console.error("Error al procesar cierre de quincena:", error);
    return NextResponse.json({ error: "Error al procesar el cierre de la quincena" }, { status: 500 });
  }
}
