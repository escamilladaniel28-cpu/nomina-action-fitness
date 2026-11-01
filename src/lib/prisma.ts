import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

// En entornos serverless (Vercel), reutilizar el cliente en el contenedor para evitar saturar el pool de conexiones
globalForPrisma.prisma = prisma;
