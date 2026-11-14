import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import * as XLSX from "xlsx-js-style";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const templateData = [
      {
        "Nombre": "Milton Daniel Escamilla",
        "Cédula": "1127595941",
        "Correo": "milton@actionfitness.com",
        "Rol": "COACH",
        "Salario Base": 1750905,
      },
      {
        "Nombre": "María Elena Gómez",
        "Cédula": "1140892341",
        "Correo": "maria.aseo@actionfitness.com",
        "Rol": "ASEADOR",
        "Salario Base": 1600000,
      },
      {
        "Nombre": "Andrés Felipe Torres",
        "Cédula": "1045678912",
        "Correo": "andres.asesor@actionfitness.com",
        "Rol": "ASESOR",
        "Salario Base": 1900000,
      },
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(templateData);

    // Ajuste de anchos de columna
    worksheet["!cols"] = [
      { wch: 30 }, // Nombre
      { wch: 18 }, // Cédula
      { wch: 32 }, // Correo
      { wch: 15 }, // Rol
      { wch: 18 }, // Salario Base
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, "Plantilla Empleados");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="Plantilla_Carga_Masiva_ActionFitness.xlsx"',
      },
    });
  } catch (error) {
    console.error("Error al generar plantilla:", error);
    return NextResponse.json(
      { error: "Error al generar la plantilla de Excel" },
      { status: 500 }
    );
  }
}
