import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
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

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        location: true,
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            createdAt: true,
          },
        },
        workLogs: {
          include: {
            location: true,
          },
          orderBy: { date: "desc" },
        },
      },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Empleado no encontrado" },
        { status: 404 }
      );
    }

    const totalHoursWorked = employee.workLogs.reduce((acc, l) => acc + l.hoursWorked, 0);
    const totalOvertimeHours = employee.workLogs.reduce(
      (acc, l) => acc + Math.max(0, l.hoursWorked - 8),
      0
    );
    const totalHolidayHours = employee.workLogs
      .filter((l) => l.isHoliday)
      .reduce((acc, l) => acc + l.hoursWorked, 0);
    const totalPayment = employee.workLogs.reduce((acc, l) => acc + l.totalPayment, 0);

    return NextResponse.json({
      employee,
      metrics: {
        totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
        totalOvertimeHours: Math.round(totalOvertimeHours * 100) / 100,
        totalHolidayHours: Math.round(totalHolidayHours * 100) / 100,
        totalPayment: Math.round(totalPayment),
        shiftsCount: employee.workLogs.length,
      },
    });
  } catch (error) {
    console.error("Error fetching employee detail 360:", error);
    return NextResponse.json(
      { error: "Error al consultar los detalles del colaborador" },
      { status: 500 }
    );
  }
}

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
    const {
      name,
      documentNumber,
      email,
      baseSalary,
      locationId,
      isActive,
      resetPassword,
      role,
    } = body;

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

    // ACCIÓN ESPECIAL: RESTABLECER CONTRASEÑA A LA CÉDULA DEL EMPLEADO
    if (resetPassword) {
      let userToReset = existingEmp.user;
      if (!userToReset) {
        userToReset = await prisma.user.findFirst({
          where: {
            OR: [
              { employeeId: existingEmp.id },
              { email: { contains: existingEmp.documentNumber } },
            ],
          },
        });
      }

      if (!userToReset) {
        return NextResponse.json(
          { error: "No se encontró un usuario vinculado a este empleado para restablecer la contraseña" },
          { status: 404 }
        );
      }

      const defaultPassword = existingEmp.documentNumber.trim();
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);

      await prisma.user.update({
        where: { id: userToReset.id },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        success: true,
        message: "Contraseña restablecida a la cédula del empleado",
      });
    }

    // Validaciones de edición completa
    const updateEmpData: any = {};

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (!cleanName) {
        return NextResponse.json({ error: "El nombre no puede estar vacío" }, { status: 400 });
      }
      updateEmpData.name = cleanName;
    }

    if (documentNumber !== undefined) {
      const cleanDoc = String(documentNumber).trim();
      if (!cleanDoc) {
        return NextResponse.json({ error: "La cédula no puede estar vacía" }, { status: 400 });
      }
      // Verificar unicidad si cambia de cédula
      if (cleanDoc !== existingEmp.documentNumber) {
        const docExists = await prisma.employee.findFirst({
          where: {
            documentNumber: cleanDoc,
            id: { not: employeeId },
          },
        });
        if (docExists) {
          return NextResponse.json(
            { error: "Ya existe otro empleado registrado con este número de cédula" },
            { status: 400 }
          );
        }
      }
      updateEmpData.documentNumber = cleanDoc;
    }

    if (baseSalary !== undefined) {
      const cleanSalaryStr = String(baseSalary).trim().replace(/\$/g, "").replace(/\s/g, "");
      const normalizedSalary = /^\d{1,3}(\.\d{3})+$/.test(cleanSalaryStr)
        ? cleanSalaryStr.replace(/\./g, "")
        : cleanSalaryStr.replace(/,/g, ".");
      const salaryNumber = parseFloat(normalizedSalary);
      if (isNaN(salaryNumber) || salaryNumber <= 0) {
        return NextResponse.json(
          { error: "El salario base debe ser un valor numérico válido mayor a 0" },
          { status: 400 }
        );
      }
      updateEmpData.baseSalary = salaryNumber;
    }

    if (role !== undefined) {
      if (role !== "COACH" && role !== "COACH_PRO") {
        return NextResponse.json(
          { error: "En esta fase solo se permite rol COACH o COACH_PRO" },
          { status: 400 }
        );
      }
      updateEmpData.role = role;
    }

    if (locationId !== undefined) {
      updateEmpData.locationId = locationId || null;
    }

    if (isActive !== undefined) {
      updateEmpData.isActive = Boolean(isActive);
    }

    // Validar correo si se proporciona
    let cleanEmail: string | null = null;
    if (email !== undefined) {
      cleanEmail = String(email).trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        return NextResponse.json(
          { error: "Por favor proporciona un correo electrónico válido" },
          { status: 400 }
        );
      }
      // Verificar si otro usuario ya tiene este correo
      const emailExists = await prisma.user.findFirst({
        where: {
          email: cleanEmail,
          employeeId: { not: employeeId },
        },
      });
      if (emailExists) {
        return NextResponse.json(
          { error: "Este correo electrónico ya está en uso por otro usuario" },
          { status: 400 }
        );
      }
    }

    // Actualizamos el empleado y el usuario vinculado
    const result = await prisma.$transaction(async (tx) => {
      const updatedEmp = await tx.employee.update({
        where: { id: employeeId },
        data: updateEmpData,
        include: { location: true, user: true },
      });

      // Actualizar usuario si existe o actualizar correo / estado
      if (existingEmp.user) {
        const userUpdateData: any = {};
        if (cleanEmail) {
          userUpdateData.email = cleanEmail;
        }

        if (isActive !== undefined) {
          if (!isActive) {
            userUpdateData.status = "INACTIVE";
          } else if (existingEmp.user.status === "INACTIVE") {
            userUpdateData.status = "ACTIVE";
          }
        }

        if (Object.keys(userUpdateData).length > 0) {
          await tx.user.update({
            where: { id: existingEmp.user.id },
            data: userUpdateData,
          });
        }
      }

      return updatedEmp;
    });

    await logAudit({
      userId: session.user.email,
      action: "UPDATE_EMPLOYEE",
      resource: `Employee:${employeeId}`,
      oldValues: {
        name: existingEmp.name,
        role: existingEmp.role,
        baseSalary: existingEmp.baseSalary,
        locationId: existingEmp.locationId,
        isActive: existingEmp.isActive,
      },
      newValues: {
        name: result.name,
        role: result.role,
        baseSalary: result.baseSalary,
        locationId: result.locationId,
        isActive: result.isActive,
      },
      ipAddress: request.headers.get("x-forwarded-for") || null,
    });

    return NextResponse.json({
      success: true,
      message: `Empleado ${result.name} actualizado exitosamente`,
      employee: result,
    });
  } catch (error: any) {
    console.error("Error al actualizar empleado:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar la solicitud" },
      { status: 500 }
    );
  }
}
