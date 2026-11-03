import { prisma } from "@/lib/prisma";

export type PeriodTypeSimple = "Q1" | "Q2";

export interface PeriodCodeInfo {
  periodCode: string; // ej. "2026-10-Q1"
  year: number;
  month: number;
  periodType: PeriodTypeSimple;
  label: string;
}

/**
 * Determina el código de quincena a partir de una fecha UTC o ISO:
 * - Días 1 a 15: Q1
 * - Días 16 a 31: Q2
 */
export function getPeriodCodeFromDate(date: Date | string): PeriodCodeInfo {
  const d = typeof date === "string" ? new Date(date) : date;
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();

  const periodType: PeriodTypeSimple = day <= 15 ? "Q1" : "Q2";
  const periodCode = `${year}-${String(month).padStart(2, "0")}-${periodType}`;
  const label = `${periodType === "Q1" ? "Quincena 1 (01-15)" : "Quincena 2 (16-fin)"} - ${String(month).padStart(2, "0")}/${year}`;

  return { periodCode, year, month, periodType, label };
}

/**
 * Devuelve el rango de fechas en UTC para una quincena o mes completo
 */
export function getPeriodDateRange(
  year: number,
  month: number,
  periodType: "Q1" | "Q2" | "ALL" | "QUINCENA_1" | "QUINCENA_2" | "MES_COMPLETO"
): { startDate: Date; endDate: Date; startDay: number; endDay: number } {
  const isQ1 = periodType === "Q1" || periodType === "QUINCENA_1";
  const isQ2 = periodType === "Q2" || periodType === "QUINCENA_2";

  if (isQ1) {
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, 15, 23, 59, 59, 999));
    return { startDate, endDate, startDay: 1, endDay: 15 };
  } else if (isQ2) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = new Date(Date.UTC(year, month - 1, 16, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, lastDay, 23, 59, 59, 999));
    return { startDate, endDate, startDay: 16, endDay: lastDay };
  } else {
    // Mes completo
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, lastDay, 23, 59, 59, 999));
    return { startDate, endDate, startDay: 1, endDay: lastDay };
  }
}

/**
 * Verifica si una fecha pertenece a una quincena que ya ha sido cerrada en la Base de Datos.
 */
export async function isPeriodClosedForDate(
  date: Date | string,
  prismaClient: typeof prisma = prisma
): Promise<{
  isClosed: boolean;
  periodCode: string;
  status?: string;
  closedAt?: Date | null;
  closedByEmail?: string | null;
  paidAt?: Date | null;
  paidByEmail?: string | null;
}> {
  const { periodCode } = getPeriodCodeFromDate(date);

  const period = await prismaClient.payrollPeriod.findUnique({
    where: { periodCode },
  });

  if (period && (period.status === "CERRADA" || period.status === "PAGADA")) {
    return {
      isClosed: true,
      periodCode,
      status: period.status,
      closedAt: period.closedAt,
      closedByEmail: period.closedByEmail,
      paidAt: period.paidAt,
      paidByEmail: period.paidByEmail,
    };
  }

  return { isClosed: false, periodCode };
}
