import { prisma } from "@/lib/prisma";

export interface LogAuditParams {
  userId?: string | null;
  action: string;
  resource: string;
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
}

export async function logAudit({
  userId,
  action,
  resource,
  oldValues,
  newValues,
  ipAddress,
}: LogAuditParams) {
  try {
    return await prisma.auditLog.create({
      data: {
        userId: userId || "SYSTEM",
        action,
        resource,
        oldValues: oldValues ? JSON.parse(JSON.stringify(oldValues)) : undefined,
        newValues: newValues ? JSON.parse(JSON.stringify(newValues)) : undefined,
        ipAddress: ipAddress || null,
      },
    });
  } catch (error) {
    console.error(`[AUDIT_ERROR] Error al registrar auditoría (${action} on ${resource}):`, error);
    return null;
  }
}
