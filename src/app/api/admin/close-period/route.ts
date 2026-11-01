import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso no autorizado. Se requiere rol ADMIN" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));
    const periodType = searchParams.get("periodType") || "QUINCENA_1";

    const isQ1 = periodType === "QUINCENA_1";
    const startDay = isQ1 ? 1 : 16;
    const endDay = isQ1 ? 15 : new Date(year, month, 0).getDate();

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    const totalLogs = await prisma.workLog.count({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
    });

    const closedLogs = await prisma.workLog.count({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
        isClosed: true,
      },
    });

    const isClosed = totalLogs > 0 && closedLogs === totalLogs;
    const isPartiallyClosed = closedLogs > 0;

    return NextResponse.json({
      year,
      month,
      periodType,
      isClosed: isClosed || isPartiallyClosed,
      totalLogs,
      closedLogs,
      openLogs: totalLogs - closedLogs,
    });
  } catch (error) {
    console.error("Error checking quincena status:", error);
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
    const { year, month, periodType, action = "CLOSE" } = body;

    if (!year || !month || !periodType) {
      return NextResponse.json({ error: "Año, mes y tipo de quincena son requeridos" }, { status: 400 });
    }

    const isQ1 = periodType === "QUINCENA_1";
    const startDay = isQ1 ? 1 : 16;
    const endDay = isQ1 ? 15 : new Date(year, month, 0).getDate();

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    const newClosedState = action === "CLOSE";

    const updateResult = await prisma.workLog.updateMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      data: {
        isClosed: newClosedState,
      },
    });

    const quincenaLabel = isQ1 ? "Quincena 1 (01 al 15)" : `Quincena 2 (16 al ${endDay})`;

    return NextResponse.json({
      success: true,
      action,
      isClosed: newClosedState,
      count: updateResult.count,
      message: newClosedState
        ? `¡${quincenaLabel} cerrada con éxito! ${updateResult.count} registros han sido bloqueados contra edición o eliminación.`
        : `¡${quincenaLabel} reabierta con éxito! ${updateResult.count} registros ahora pueden ser modificados.`,
    });
  } catch (error) {
    console.error("Error closing quincena:", error);
    return NextResponse.json({ error: "Error al procesar el cierre de la quincena" }, { status: 500 });
  }
}
