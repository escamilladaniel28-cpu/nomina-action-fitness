import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateCompanyPayrollMultiSheetExcel } from "@/lib/multi-sheet-payroll-excel";

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso no autorizado. Se requiere rol ADMIN" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));
    const periodType = (searchParams.get("periodType") || "QUINCENA_1") as "QUINCENA_1" | "QUINCENA_2";

    const isQ1 = periodType === "QUINCENA_1";
    const startDay = isQ1 ? 1 : 16;
    const endDay = isQ1 ? 15 : new Date(year, month, 0).getDate();

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    // Obtener todos los empleados de la empresa
    const employees = await prisma.employee.findMany({
      orderBy: { name: "asc" },
    });

    // Obtener todos los registros de turnos de la quincena
    const workLogs = await prisma.workLog.findMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        employee: true,
      },
      orderBy: { date: "asc" },
    });

    const monthName = MONTH_NAMES[month - 1] || "Mes";
    const periodLabel = isQ1
      ? `Quincena 1 (01 al 15 de ${monthName} ${year})`
      : `Quincena 2 (16 al ${endDay} de ${monthName} ${year})`;

    const excelBuffer = generateCompanyPayrollMultiSheetExcel(employees as any, workLogs as any, {
      year,
      month,
      periodType,
      label: periodLabel,
    });

    const filename = `Nomina_ActionFitness_${isQ1 ? "Q1" : "Q2"}_${monthName}_${year}.xlsx`;

    return new Response(Buffer.from(excelBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error generating multi-sheet payroll excel:", error);
    return NextResponse.json(
      { error: "Error al generar el Excel multi-pestaña de la nómina" },
      { status: 500 }
    );
  }
}
