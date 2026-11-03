import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // Si es EMPLEADO, solo puede ver su propio perfil
    if (session.user.role === "EMPLOYEE") {
      const myEmployee = await prisma.employee.findMany({
        where: { id: session.user.employeeId || "unauthorized" },
        include: {
          location: true,
          _count: {
            select: { workLogs: true },
          },
        },
      });
      return NextResponse.json(myEmployee);
    }

    // Si es ADMIN, ve todos los empleados
    const employees = await prisma.employee.findMany({
      orderBy: { name: "asc" },
      include: {
        location: true,
        _count: {
          select: { workLogs: true },
        },
      },
    });

    return NextResponse.json(employees);
  } catch (error) {
    console.error("Error fetching employees:", error);
    return NextResponse.json(
      { error: "Error al consultar los empleados" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Solo administradores pueden crear empleados" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, documentNumber, role, baseSalary } = body;

    if (!name || !role || !baseSalary) {
      return NextResponse.json(
        { error: "Nombre, rol y salario base son obligatorios" },
        { status: 400 }
      );
    }

    const cleanRole = String(role).toUpperCase().trim();
    if (cleanRole === "ASESOR" || cleanRole === "ASEADOR") {
      return NextResponse.json(
        { error: "Rol en mantenimiento para Fase 2" },
        { status: 400 }
      );
    }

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

    const employee = await prisma.employee.create({
      data: {
        name: String(name).trim(),
        documentNumber: documentNumber ? String(documentNumber).trim() : "1000000000",
        role: role as any,
        baseSalary: salaryNumber,
      },
    });

    return NextResponse.json(employee, { status: 201 });
  } catch (error) {
    console.error("Error creating employee:", error);
    return NextResponse.json(
      { error: "Error al registrar el empleado" },
      { status: 500 }
    );
  }
}
