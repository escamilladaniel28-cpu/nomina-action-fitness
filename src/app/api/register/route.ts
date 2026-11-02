import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { getBaseSalaryByRole } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, documentNumber, email, password, role } = body;

    // 1. Validaciones de presencia
    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { error: "El nombre completo es obligatorio" },
        { status: 400 }
      );
    }

    if (!documentNumber || !String(documentNumber).trim()) {
      return NextResponse.json(
        { error: "La cédula de ciudadanía es obligatoria" },
        { status: 400 }
      );
    }

    if (!email || !String(email).trim()) {
      return NextResponse.json(
        { error: "El correo electrónico es obligatorio" },
        { status: 400 }
      );
    }

    if (!password || String(password).length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres" },
        { status: 400 }
      );
    }

    const cleanRole = String(role).toUpperCase().trim();
    if (cleanRole === "ASESOR" || cleanRole === "ASEADOR") {
      return NextResponse.json(
        { error: "Rol en mantenimiento (disponible en Fase 2)" },
        { status: 400 }
      );
    }

    const allowedRoles: Role[] = ["COACH", "COACH_PRO"];
    if (!allowedRoles.includes(cleanRole as Role)) {
      return NextResponse.json(
        { error: "Rol no válido para esta fase. Solo se permite COACH o COACH_PRO" },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanDoc = String(documentNumber).trim();
    const cleanName = String(name).trim();

    // 2. Validar duplicidad de Correo
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Este correo electrónico ya se encuentra registrado" },
        { status: 400 }
      );
    }

    // 3. Validar duplicidad de Cédula
    const existingEmployee = await prisma.employee.findFirst({
      where: { documentNumber: cleanDoc },
    });

    if (existingEmployee) {
      return NextResponse.json(
        { error: "Esta cédula de ciudadanía ya está registrada en el sistema" },
        { status: 400 }
      );
    }

    // 4. Hashear contraseña de forma segura
    const hashedPassword = await bcrypt.hash(password, 10);

    // 5. Asignar salario base automáticamente según el rol seleccionado
    const assignedSalary = getBaseSalaryByRole(cleanRole);

    // Buscar sede por defecto para vincular al colaborador
    const defaultLocation =
      (await prisma.location.findUnique({ where: { name: "CC Viva" } })) ||
      (await prisma.location.findFirst());

    // 6. Crear el Employee con el salario del rol y el User con status: PENDING
    const result = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: {
          name: cleanName,
          documentNumber: cleanDoc,
          role: cleanRole as Role,
          baseSalary: assignedSalary, // Salario asignado automáticamente según el rol
          locationId: defaultLocation?.id || null,
        },
      });

      const user = await tx.user.create({
        data: {
          email: cleanEmail,
          password: hashedPassword,
          role: "EMPLOYEE",
          status: "PENDING",
          employeeId: employee.id,
        },
        include: { employee: true },
      });

      return { user, employee };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Registro exitoso. Tu cuenta está en revisión por la Gerencia.",
        user: {
          id: result.user.id,
          email: result.user.email,
          status: result.user.status,
          employee: {
            id: result.employee.id,
            name: result.employee.name,
            documentNumber: result.employee.documentNumber,
            role: result.employee.role,
          },
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error en registro de usuario:", error);
    const errorMessage = error?.message || String(error) || "Error interno al procesar el registro";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
