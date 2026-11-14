import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx-js-style";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { SMMLV_2026 } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No se seleccionó ningún archivo Excel" },
        { status: 400 }
      );
    }

    // Leemos el buffer del archivo
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: "buffer" });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return NextResponse.json(
        { error: "El archivo no contiene hojas de cálculo válidas" },
        { status: 400 }
      );
    }

    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

    if (!rawRows || rawRows.length === 0) {
      return NextResponse.json(
        { error: "El archivo Excel está vacío o no contiene filas de datos" },
        { status: 400 }
      );
    }

    let successCount = 0;
    const errors: string[] = [];
    const processedEmployees: Array<{ name: string; documentNumber: string; role: string; email: string; salary: number }> = [];

    // Helper para buscar claves sin importar mayúsculas, minúsculas o tildes
    const getVal = (row: Record<string, any>, possibleKeys: string[]): any => {
      const rowKeys = Object.keys(row);
      for (const pk of possibleKeys) {
        const foundKey = rowKeys.find(
          (k) =>
            k.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") ===
            pk.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        );
        if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
          return row[foundKey];
        }
      }
      return undefined;
    };

    for (let index = 0; index < rawRows.length; index++) {
      const row = rawRows[index];
      const rowNum = index + 2; // +2 por encabezado y base 1

      const rawName = getVal(row, ["Nombre", "Nombre Completo", "Name", "Empleado"]);
      const rawDoc = getVal(row, ["Cédula", "Cedula", "Documento", "Identificacion", "C.C.", "documentNumber"]);
      const rawEmail = getVal(row, ["Correo", "Correo Electrónico", "Email", "Mail"]);
      const rawRole = getVal(row, ["Rol", "Cargo", "Role", "Puesto"]);
      const rawSalary = getVal(row, ["Salario Base", "Salario", "Sueldo", "BaseSalary", "Basico", "Salario Base Mes"]);

      if (!rawName || !rawDoc || !rawEmail) {
        errors.push(`Fila ${rowNum}: Faltan campos obligatorios (Nombre, Cédula o Correo).`);
        continue;
      }

      const name = String(rawName).trim();
      const documentNumber = String(rawDoc).trim().replace(/\D/g, "");
      const email = String(rawEmail).trim().toLowerCase();

      if (!documentNumber) {
        errors.push(`Fila ${rowNum}: Cédula inválida.`);
        continue;
      }

      // Normalización de Rol (Fase 1: COACH por defecto)
      let role: Role = "COACH";
      if (rawRole) {
        const rStr = String(rawRole).trim().toUpperCase();
        if (rStr.includes("COACH PRO") || rStr.includes("COACH_PRO") || rStr.includes("MASTER")) {
          role = "COACH_PRO";
        } else if (rStr.includes("COACH") || rStr.includes("ENTRENADOR")) {
          role = "COACH";
        } else if (rStr.includes("ASEA") || rStr.includes("LIMPIEZA") || rStr.includes("SERVICIOS")) {
          role = "ASEADOR";
        } else if (rStr.includes("ASESOR") || rStr.includes("RECEPCION") || rStr.includes("COMERCIAL")) {
          role = "ASESOR";
        }
      }

      // Normalización de Salario Base
      let baseSalary = role === "COACH_PRO" ? 2_200_000 : SMMLV_2026;
      if (rawSalary !== undefined && rawSalary !== null) {
        const cleanSalaryStr = String(rawSalary).replace(/[^\d]/g, "");
        const parsedSalary = parseFloat(cleanSalaryStr);
        if (!isNaN(parsedSalary) && parsedSalary > 0) {
          baseSalary = parsedSalary;
        }
      }

      try {
        // Contraseña por defecto: el mismo número de cédula del empleado
        const defaultPasswordHash = await bcrypt.hash(documentNumber, 10);

        // 1. Buscar si ya existe el Empleado por cédula
        let employee = await prisma.employee.findFirst({
          where: { documentNumber },
        });

        if (employee) {
          // Actualizamos los datos del empleado existente
          employee = await prisma.employee.update({
            where: { id: employee.id },
            data: {
              name,
              role,
              baseSalary,
            },
          });
        } else {
          // Creamos el nuevo empleado
          employee = await prisma.employee.create({
            data: {
              name,
              documentNumber,
              role,
              baseSalary,
            },
          });
        }

        // 2. Crear o Actualizar el User asociado con status ACTIVE
        const existingUser = await prisma.user.findUnique({
          where: { email },
        });

        if (existingUser) {
          await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              status: "ACTIVE",
              employeeId: employee.id,
            },
          });
        } else {
          await prisma.user.create({
            data: {
              email,
              password: defaultPasswordHash,
              role: "EMPLOYEE",
              status: "ACTIVE", // Activo automáticamente
              employeeId: employee.id,
            },
          });
        }

        successCount++;
        processedEmployees.push({
          name,
          documentNumber,
          role,
          email,
          salary: baseSalary,
        });
      } catch (err: any) {
        console.error(`Error procesando fila ${rowNum}:`, err);
        errors.push(`Fila ${rowNum} (${name}): Error de base de datos.`);
      }
    }

    return NextResponse.json({
      success: true,
      count: successCount,
      message: `${successCount} empleados cargados exitosamente`,
      errors: errors.length > 0 ? errors : undefined,
      employees: processedEmployees,
    });
  } catch (error: any) {
    console.error("Error en carga masiva de empleados:", error);
    return NextResponse.json(
      { error: "Error interno al procesar el archivo Excel" },
      { status: 500 }
    );
  }
}
