import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;

    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA:
    // Si la quincena está cerrada, nadie puede eliminar el registro
    if (workLog.isClosed) {
      return NextResponse.json(
        {
          error:
            "Acción denegada: Este turno pertenece a una quincena ya cerrada y archivada por la Gerencia. No puede ser eliminado ni modificado.",
        },
        { status: 403 }
      );
    }

    // Si es un empleado, solo puede eliminar sus propios registros
    if (session.user.role === "EMPLOYEE" && workLog.employeeId !== session.user.employeeId) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar registros de otros empleados" },
        { status: 403 }
      );
    }

    await prisma.workLog.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Registro eliminado con éxito" });
  } catch (error) {
    console.error("Error deleting work log:", error);
    return NextResponse.json(
      { error: "Error al eliminar el registro" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;
    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA
    if (workLog.isClosed) {
      return NextResponse.json(
        {
          error:
            "Acción denegada: Este turno pertenece a una quincena ya cerrada por la Gerencia. No se permiten modificaciones.",
        },
        { status: 403 }
      );
    }

    // Seguridad: Solo el Administrador o Gerencia puede modificar turnos registrados
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado: Solo el Administrador o Gerencia puede modificar turnos ya registrados" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const updated = await prisma.workLog.update({
      where: { id },
      data: body,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating work log:", error);
    return NextResponse.json(
      { error: "Error al actualizar el registro de turno" },
      { status: 500 }
    );
  }
}
