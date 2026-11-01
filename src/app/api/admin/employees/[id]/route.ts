import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const { id: employeeId } = await params;
    if (!employeeId) {
      return NextResponse.json(
        { error: "ID de empleado obligatorio" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { baseSalary, locationId, isActive } = body;

    const salaryNumber = parseFloat(baseSalary);
    if (isNaN(salaryNumber) || salaryNumber <= 0) {
      return NextResponse.json(
        { error: "El salario base debe ser un valor numérico válido mayor a 0" },
        { status: 400 }
      );
    }

    const existingEmp = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { user: true },
    });

    if (!existingEmp) {
      return NextResponse.json(
        { error: "Empleado no encontrado" },
        { status: 404 }
      );
    }

    // Actualizamos el empleado y el estado de su usuario
    const result = await prisma.$transaction(async (tx) => {
      const updatedEmp = await tx.employee.update({
        where: { id: employeeId },
        data: {
          baseSalary: salaryNumber,
          locationId: locationId || null,
          isActive: Boolean(isActive),
        },
        include: { location: true },
      });

      if (existingEmp.user) {
        let newStatus = existingEmp.user.status;
        if (!isActive) {
          newStatus = "INACTIVE";
        } else if (existingEmp.user.status === "INACTIVE") {
          newStatus = "ACTIVE";
        }

        await tx.user.update({
          where: { id: existingEmp.user.id },
          data: { status: newStatus },
        });
      }

      return updatedEmp;
    });

    return NextResponse.json({
      success: true,
      message: `Empleado ${result.name} actualizado exitosamente`,
      employee: result,
    });
  } catch (error) {
    console.error("Error al actualizar empleado:", error);
    return NextResponse.json(
      { error: "Error al actualizar los datos del empleado" },
      { status: 500 }
    );
  }
}
