import { z } from "zod";

export const EmployeeSchema = z.object({
  name: z.string().min(2, "El nombre completo debe tener al menos 2 caracteres"),
  documentNumber: z
    .string()
    .min(5, "La cédula debe tener al menos 5 dígitos")
    .regex(/^\d+$/, "La cédula debe contener únicamente números"),
  role: z.enum(["COACH", "COACH_PRO", "ASEADOR", "ASESOR"], {
    message: "Selecciona un rol válido",
  }),
  baseSalary: z
    .number()
    .positive("El salario base debe ser mayor a 0"),
  locationId: z.string().optional().nullable(),
});

export type EmployeeFormData = z.infer<typeof EmployeeSchema>;

export const WorkLogSchema = z.object({
  employeeId: z.string().min(1, "Debes seleccionar un colaborador"),
  locationId: z.string().optional(),
  date: z.string().min(1, "La fecha es obligatoria"),
  shiftType: z.enum(["AM", "PM", "PARTIDO", "INTERMEDIO", "DESCANSO"], {
    message: "Selecciona un tipo de turno válido",
  }),
  startTime1: z.string().min(1, "Hora de inicio obligatoria"),
  endTime1: z.string().min(1, "Hora de fin obligatoria"),
  startTime2: z.string().optional().nullable(),
  endTime2: z.string().optional().nullable(),
  authorizedBy: z.string().min(2, "El campo de persona que autoriza es obligatorio"),
  authorizedNovedad: z.boolean().optional(),
});

export type WorkLogFormData = z.infer<typeof WorkLogSchema>;
