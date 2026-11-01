import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getBaseSalaryByRole } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId, baseSalary } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "El ID de usuario es obligatorio" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { employee: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "El usuario no fue encontrado" },
        { status: 404 }
      );
    }

    if (!user.employeeId || !user.employee) {
      return NextResponse.json(
        { error: "El usuario no tiene un perfil de empleado vinculado" },
        { status: 400 }
      );
    }

    // Salario asignado: si el empleado ya tiene un salario asignado por su rol (> 0), se respeta;
    // si no tiene o viene en la petición, se evalúa con el diccionario por rol.
    let finalSalary = user.employee.baseSalary;
    if (baseSalary && !isNaN(Number(baseSalary)) && Number(baseSalary) > 0) {
      finalSalary = Number(baseSalary);
    } else if (!finalSalary || finalSalary <= 0) {
      finalSalary = getBaseSalaryByRole(user.employee.role);
    }

    // Actualizamos el User a ACTIVE (la Gerente solo aprueba el acceso)
    const updated = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { status: "ACTIVE" },
      });

      const updatedEmployee = await tx.employee.update({
        where: { id: user.employeeId! },
        data: { baseSalary: finalSalary },
      });

      return { user: updatedUser, employee: updatedEmployee };
    });

    return NextResponse.json({
      success: true,
      message: `¡Empleado ${updated.employee.name} aprobado exitosamente con salario de $${updated.employee.baseSalary.toLocaleString("es-CO")} COP!`,
      user: updated.user,
      employee: updated.employee,
    });
  } catch (error) {
    console.error("Error al aprobar usuario:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar la aprobación" },
      { status: 500 }
    );
  }
}
