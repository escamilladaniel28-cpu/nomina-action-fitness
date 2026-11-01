import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const pendingUsers = await prisma.user.findMany({
      where: {
        status: "PENDING",
      },
      include: {
        employee: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      count: pendingUsers.length,
      users: pendingUsers.map((u) => ({
        id: u.id,
        email: u.email,
        status: u.status,
        createdAt: u.createdAt,
        employee: u.employee
          ? {
              id: u.employee.id,
              name: u.employee.name,
              documentNumber: u.employee.documentNumber,
              role: u.employee.role,
              baseSalary: u.employee.baseSalary,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("Error al obtener solicitudes pendientes:", error);
    return NextResponse.json(
      { error: "Error al consultar las solicitudes pendientes" },
      { status: 500 }
    );
  }
}
