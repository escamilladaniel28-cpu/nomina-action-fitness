import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 días
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credenciales",
      credentials: {
        email: { label: "Correo o Cédula", type: "text", placeholder: "correo@actionfitness.com o Cédula" },
        password: { label: "Contraseña", type: "password" },
        pin: { label: "Código de Seguridad (PIN)", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Por favor ingresa tu correo o cédula y contraseña");
        }

        const identifier = String(credentials.email).trim();
        const pin = credentials.pin ? String(credentials.pin).trim() : "";

        // Si la tabla de usuarios está vacía, sembramos automáticamente cuentas iniciales
        const userCount = await prisma.user.count();
        if (userCount === 0) {
          await seedInitialUsers();
        }

        let user = null;

        // Búsqueda inteligente:
        // Si contiene '@', se busca por correo electrónico
        // Si no contiene '@' (número de cédula), se busca por documentNumber en Employee
        if (identifier.includes("@")) {
          user = await prisma.user.findUnique({
            where: { email: identifier.toLowerCase() },
            include: { employee: true },
          });
        } else {
          const employee = await prisma.employee.findFirst({
            where: { documentNumber: identifier },
            include: { user: true },
          });

          if (employee && employee.user) {
            user = await prisma.user.findUnique({
              where: { id: employee.user.id },
              include: { employee: true },
            });
          }
        }

        if (!user) {
          throw new Error("Credenciales inválidas. Usuario no encontrado");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
        if (!isPasswordValid) {
          throw new Error("Contraseña incorrecta");
        }

        // BLOQUEO DE CUENTAS PENDIENTES DE APROBACIÓN GERENCIAL
        if (user.status === "PENDING") {
          throw new Error("Tu cuenta está en revisión por la Gerencia");
        }

        // BLOQUEO DE CUENTAS DESACTIVADAS POR LA GERENCIA
        if (user.status === "INACTIVE" || (user.employee && !user.employee.isActive)) {
          throw new Error("Tu cuenta ha sido desactivada por la Gerencia");
        }

        // VALIDACIÓN DE PIN EXCLUSIVO PARA ROL ADMIN
        if (user.role === "ADMIN") {
          if (!pin) {
            throw new Error("Código de Seguridad (PIN) requerido para Administrador");
          }

          // Si el usuario admin en la base de datos no tiene PIN aún, lo inicializamos con "2828"
          let storedPin = user.securityPin;
          if (!storedPin) {
            storedPin = await bcrypt.hash("2828", 10);
            await prisma.user.update({
              where: { id: user.id },
              data: { securityPin: storedPin },
            });
          }

          const isPinValid = await bcrypt.compare(pin, storedPin);
          if (!isPinValid) {
            throw new Error("PIN de seguridad incorrecto");
          }
        }
        // Si el usuario es EMPLOYEE, ignora el PIN.

        return {
          id: user.id,
          email: user.email,
          name: user.employee?.name || (user.role === "ADMIN" ? "Gerente General" : user.email),
          role: user.role as "ADMIN" | "EMPLOYEE",
          employeeId: user.employeeId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.employeeId = user.employeeId;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "ADMIN" | "EMPLOYEE";
        session.user.employeeId = token.employeeId as string | null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || "action-fitness-super-secret-key-2026-viva-barranquilla",
};

/**
 * Función para sembrar usuarios iniciales con contraseñas seguras hasheadas
 */
export async function seedInitialUsers() {
  try {
    const adminPassword = await bcrypt.hash("admin123", 10);
    const adminPin = await bcrypt.hash("2828", 10);
    const employeePassword = await bcrypt.hash("empleado123", 10);

    // 1. Crear o asegurar empleados existentes
    let coach = await prisma.employee.findFirst({ where: { role: "COACH" } });
    if (!coach) {
      coach = await prisma.employee.create({
        data: {
          name: "Milton Daniel Escamilla",
          documentNumber: "1127595941",
          role: "COACH",
          baseSalary: 1750905,
        },
      });
    }

    let aseador = await prisma.employee.findFirst({ where: { role: "ASEADOR" } });
    if (!aseador) {
      aseador = await prisma.employee.create({
        data: {
          name: "María Elena Gómez",
          documentNumber: "1140892341",
          role: "ASEADOR",
          baseSalary: 1600000,
        },
      });
    }

    // 2. Crear o actualizar Administrador (Gerente) con PIN "2828" hasheado
    await prisma.user.upsert({
      where: { email: "admin@actionfitness.com" },
      update: {
        securityPin: adminPin,
      },
      create: {
        email: "admin@actionfitness.com",
        password: adminPassword,
        securityPin: adminPin,
        role: "ADMIN",
      },
    });

    // 3. Crear Usuario Empleado Coach
    await prisma.user.upsert({
      where: { email: "coach.juan@actionfitness.com" },
      update: {},
      create: {
        email: "coach.juan@actionfitness.com",
        password: employeePassword,
        role: "EMPLOYEE",
        employeeId: coach.id,
      },
    });

    // 4. Crear Usuario Empleada Aseadora
    await prisma.user.upsert({
      where: { email: "aseo.maria@actionfitness.com" },
      update: {},
      create: {
        email: "aseo.maria@actionfitness.com",
        password: employeePassword,
        role: "EMPLOYEE",
        employeeId: aseador.id,
      },
    });
  } catch (error) {
    console.error("Error al sembrar usuarios iniciales:", error);
  }
}
