"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Employee } from "@/types/payroll";
import {
  ShiftTypeValue,
  EXACT_SHIFTS,
  getShiftScheduleForDate,
  isColombianHolidayOrSunday,
  isNextDayHolidayOrSunday,
  isPartidoAllowedOnDate,
  PAYROLL_CONSTANTS,
} from "@/lib/constants";
import { calculateShiftWithTimes } from "@/lib/calculations";
import { WorkLogSchema, WorkLogFormData } from "@/lib/validations";
import { useToast } from "@/components/ToastProvider";
import {
  Clock,
  Calendar,
  User,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Split,
  Sparkles,
  AlertTriangle,
  MapPin,
  Lock,
} from "lucide-react";

interface WorkLogFormProps {
  employees: Employee[];
  onLogCreated: () => void;
}

export default function WorkLogForm({ employees, onLogCreated }: WorkLogFormProps) {
  const toast = useToast();
  const { data: session } = useSession();
  const isEmployee = session?.user?.role === "EMPLOYEE";

  const [locations, setLocations] = useState<Array<{ id: string; name: string; costCenterCode: string }>>([]);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const initialDate = useMemo(() => new Date().toISOString().split("T")[0], []);
  const initialSchedule = useMemo(() => getShiftScheduleForDate("AM", initialDate), [initialDate]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<WorkLogFormData>({
    resolver: zodResolver(WorkLogSchema),
    defaultValues: {
      employeeId: employees[0]?.id || "",
      locationId: employees[0]?.locationId || "",
      date: initialDate,
      shiftType: "AM",
      startTime1: initialSchedule.startTime1,
      endTime1: initialSchedule.endTime1,
      startTime2: EXACT_SHIFTS.PARTIDO.startTime2 || "17:10",
      endTime2: EXACT_SHIFTS.PARTIDO.endTime2 || "20:20",
      authorizedBy: "Gerencia / Coordinación Action Fitness",
      authorizedNovedad: false,
    },
  });

  // Observadores de formulario en tiempo real
  const watchedEmployeeId = watch("employeeId");
  const watchedLocationId = watch("locationId");
  const watchedDate = watch("date");
  const watchedShiftType = watch("shiftType");
  const watchedStartTime1 = watch("startTime1");
  const watchedEndTime1 = watch("endTime1");
  const watchedStartTime2 = watch("startTime2");
  const watchedEndTime2 = watch("endTime2");
  const watchedAuthorizedBy = watch("authorizedBy");
  const watchedAuthorizedNovedad = watch("authorizedNovedad");

  // Cargar Sedes disponibles
  useEffect(() => {
    fetch("/api/locations")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLocations(data);
          if (data.length > 0 && !watchedLocationId) {
            setValue("locationId", data[0].id);
          }
        }
      })
      .catch((err) => console.error("Error al cargar sedes:", err));
  }, [setValue, watchedLocationId]);

  // Si es empleado, fijar obligatoriamente la autorización
  useEffect(() => {
    if (isEmployee) {
      setValue("authorizedBy", "Gerencia / Coordinación Action Fitness");
    }
  }, [isEmployee, setValue]);

  // Empleado seleccionado
  const selectedEmployee = useMemo(() => {
    return employees.find((e) => e.id === watchedEmployeeId) || employees[0] || null;
  }, [employees, watchedEmployeeId]);

  // Sincronizar selección inicial de empleado y su sede
  useEffect(() => {
    if (employees.length > 0 && !watchedEmployeeId) {
      const first = employees[0];
      setValue("employeeId", first.id);
      if (first.locationId) {
        setValue("locationId", first.locationId);
      }
    }
  }, [employees, watchedEmployeeId, setValue]);

  // Detección automática de Festivo o Domingo (y día siguiente para cruces de medianoche)
  const holidayStatus = useMemo(() => isColombianHolidayOrSunday(watchedDate || initialDate), [watchedDate, initialDate]);
  const isHoliday = holidayStatus.isHoliday;
  const isNextDayHoliday = useMemo(() => isNextDayHolidayOrSunday(watchedDate || initialDate), [watchedDate, initialDate]);
  const isWeekendOrHoliday = holidayStatus.isSaturday || holidayStatus.isSunday || holidayStatus.isHoliday;

  // Actualizar automáticamente los horarios cuando cambia fecha o tipo de turno
  const handleShiftChange = (newShift: ShiftTypeValue) => {
    setValue("shiftType", newShift);
    const schedule = getShiftScheduleForDate(newShift, watchedDate || initialDate);
    setValue("startTime1", schedule.startTime1);
    setValue("endTime1", schedule.endTime1);
    if (newShift === "PARTIDO") {
      setValue("startTime2", schedule.startTime2 || "17:10");
      setValue("endTime2", schedule.endTime2 || "20:20");
    }
  };

  const handleEmployeeChange = (newEmpId: string) => {
    setValue("employeeId", newEmpId);
    const found = employees.find((e) => e.id === newEmpId);
    if (found?.locationId) {
      setValue("locationId", found.locationId);
    }
  };

  const isPartido = watchedShiftType === "PARTIDO";
  const isDescanso = watchedShiftType === "DESCANSO";
  const isCoach = selectedEmployee?.role === "COACH" || selectedEmployee?.role === "COACH_PRO";

  // Validación operativa de turno partido (solo lunes a viernes)
  const partidoValidation = useMemo(() => isPartidoAllowedOnDate(watchedDate || initialDate), [watchedDate, initialDate]);

  // Horario Único de Fin de Semana (Coaches)
  useEffect(() => {
    if (isCoach && isWeekendOrHoliday) {
      if (!watchedAuthorizedNovedad && (watchedShiftType === "PM" || watchedShiftType === "PARTIDO" || watchedShiftType === "INTERMEDIO")) {
        handleShiftChange("AM");
      }
    }
  }, [isCoach, isWeekendOrHoliday, watchedAuthorizedNovedad, watchedShiftType]);

  useEffect(() => {
    if (!isWeekendOrHoliday) {
      setValue("authorizedNovedad", false);
    }
  }, [isWeekendOrHoliday, setValue]);

  const activeSalary = selectedEmployee?.baseSalary || 0;

  // Cálculo en tiempo real con tiempos exactos y salario real del empleado
  const preview = useMemo(() => {
    if (!selectedEmployee || activeSalary <= 0) return null;
    if (isDescanso) {
      return {
        hourlyRate: 0,
        totalMinutes: 0,
        hoursWorked: 0,
        formattedDuration: "0 horas",
        regularHours: 0,
        regularDayHours: 0,
        regularNightHours: 0,
        overtimeHours: 0,
        isHoliday,
        multiplierUsed: 0,
        regularPayment: 0,
        regularDayPayment: 0,
        regularNightPayment: 0,
        overtimePayment: 0,
        totalPayment: 0,
      };
    }
    return calculateShiftWithTimes(
      activeSalary,
      watchedStartTime1 || "05:00",
      watchedEndTime1 || "13:00",
      isPartido ? watchedStartTime2 : null,
      isPartido ? watchedEndTime2 : null,
      isHoliday,
      isNextDayHoliday
    );
  }, [activeSalary, selectedEmployee, watchedStartTime1, watchedEndTime1, watchedStartTime2, watchedEndTime2, isPartido, isDescanso, isHoliday, isNextDayHoliday]);

  const onSubmit = async (data: WorkLogFormData) => {
    if (!selectedEmployee) {
      setFeedback({ type: "error", message: "Selecciona un empleado primero." });
      return;
    }

    if (!data.authorizedBy?.trim()) {
      setFeedback({ type: "error", message: "Indica el nombre de la persona que autoriza." });
      return;
    }

    // Validación de Turno Partido: solo lunes a viernes
    if (isPartido) {
      const validation = isPartidoAllowedOnDate(data.date);
      if (!validation.allowed) {
        setFeedback({
          type: "error",
          message: validation.reason || "Los turnos partidos solo se laboran de lunes a viernes",
        });
        return;
      }
    }

    // Validación Horario Único de Fin de Semana para Coaches
    if (isCoach && isWeekendOrHoliday && data.shiftType === "PM" && !data.authorizedNovedad) {
      setFeedback({
        type: "error",
        message:
          "Los fines de semana y festivos no hay servicio de coach en la tarde. Marca la casilla 'Autorizar Novedad' si se trata de un evento especial.",
      });
      return;
    }

    if (preview && preview.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS) {
      setFeedback({
        type: "error",
        message: `Límite legal excedido: El turno tiene ${preview.overtimeHours} horas extras. La ley laboral colombiana prohíbe registrar más de 2 horas extras al día (máximo 10 horas totales).`,
      });
      return;
    }

    setFeedback(null);

    try {
      const s1 = isDescanso ? "00:00" : data.startTime1;
      const e1 = isDescanso ? "00:00" : data.endTime1;

      const res = await fetch("/api/work-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: selectedEmployee.id,
          locationId: data.locationId || undefined,
          date: data.date,
          shiftType: data.shiftType,
          startTime1: s1,
          endTime1: e1,
          startTime2: isPartido ? data.startTime2 : null,
          endTime2: isPartido ? data.endTime2 : null,
          authorizedBy: data.authorizedBy.trim(),
          authorizedNovedad: data.authorizedNovedad,
          isHoliday,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Ocurrió un error al registrar el turno, intenta de nuevo");
      }

      toast.success("¡Turno registrado exitosamente!");
      setFeedback({
        type: "success",
        message: `¡Turno ${data.shiftType} registrado! Duración: ${resData.calculation.formattedDuration} | Total: $${resData.workLog.totalPayment.toLocaleString("es-CO")} COP`,
      });
      onLogCreated();
    } catch (err: any) {
      const msg =
        err.message && !err.message.includes("Prisma") && !err.message.includes("500")
          ? err.message
          : "Ocurrió un error, intenta de nuevo";
      setFeedback({ type: "error", message: msg });
      toast.error(msg);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-6">
      <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              Registro de Horas y Turnos
            </h2>
            <p className="text-[11px] text-slate-400">
              Ingresa los datos del turno laborado
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-5 p-3.5 rounded-xl text-xs flex items-center gap-2 border font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Campo Empleado */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-slate-400" />
            Colaborador *
          </label>
          <select
            id="employee-select"
            value={watchedEmployeeId || (selectedEmployee?.id ?? "")}
            onChange={(e) => handleEmployeeChange(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer truncate"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.role})
              </option>
            ))}
          </select>
          {errors.employeeId && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.employeeId.message}
            </span>
          )}
          {selectedEmployee && (
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 px-0.5 font-medium">
              <span>Básico: ${selectedEmployee.baseSalary.toLocaleString("es-CO")} COP</span>
              <span className="font-mono text-slate-400">
                Hora: ${(selectedEmployee.baseSalary / 210).toLocaleString("es-CO", { maximumFractionDigits: 0 })}
              </span>
            </div>
          )}
        </div>

        {/* Sede de Trabajo (Multi-sede Barranquilla) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Sede donde se laboró el turno *
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Centro de Costos Action Fitness
            </span>
          </label>
          <select
            {...register("locationId")}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm cursor-pointer"
          >
            {locations.length === 0 ? (
              <option value="">Cargando sedes de Barranquilla...</option>
            ) : (
              locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} — Centro de Costos: {loc.costCenterCode}
                </option>
              ))
            )}
          </select>
          {errors.locationId && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.locationId.message}
            </span>
          )}
        </div>

        {/* Cuadrícula de 2 Columnas para Fecha y Turno */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Fecha del Turno *
            </label>
            <input
              type="date"
              {...register("date")}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer"
            />
            {errors.date && (
              <span className="text-red-500 text-xs font-semibold mt-1 block">
                {errors.date.message}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Tipo de Turno *
            </label>
            <select
              value={watchedShiftType}
              onChange={(e) => handleShiftChange(e.target.value as ShiftTypeValue)}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer"
            >
              <option value="AM">
                AM ({isWeekendOrHoliday ? "07:00 a 13:00 - 6 horas" : "05:00 a 13:00 - 8 horas"})
              </option>
              {!isCoach || !isWeekendOrHoliday || watchedAuthorizedNovedad ? (
                <option value="PM">
                  PM ({isWeekendOrHoliday ? "13:00 a 21:00 - Novedad / Evento Especial" : "13:00 a 21:00 - 8 horas"})
                </option>
              ) : (
                <option value="PM" disabled className="text-slate-400 bg-slate-100">
                  PM (Bloqueado FDS - Requiere Autorizar Novedad)
                </option>
              )}
              {(!isCoach || !isWeekendOrHoliday) && (
                <option value="INTERMEDIO">INTERMEDIO (10:00 a 18:00 - 8 horas)</option>
              )}
              {(!isCoach || !isWeekendOrHoliday) && (
                <option value="PARTIDO">PARTIDO - Coaches (7h 25m)</option>
              )}
              <option value="DESCANSO">DESCANSO (Día libre / No laborado - 0h)</option>
            </select>
            {errors.shiftType && (
              <span className="text-red-500 text-xs font-semibold mt-1 block">
                {errors.shiftType.message}
              </span>
            )}
          </div>
        </div>

        {/* Casilla de Autorizar Novedad */}
        {isCoach && isWeekendOrHoliday && (
          <div
            className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
              watchedAuthorizedNovedad
                ? "bg-amber-50/95 border-amber-300 text-amber-950 shadow-xs"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Sparkles
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  watchedAuthorizedNovedad ? "text-amber-600" : "text-slate-400"
                }`}
              />
              <div className="text-xs">
                <p className="font-bold flex items-center gap-1.5">
                  Horario de Fin de Semana: Turno AM (07:00 a 13:00)
                  {watchedAuthorizedNovedad && (
                    <span className="px-2 py-0.2 bg-amber-200 text-amber-900 rounded-full text-[10px] font-black uppercase">
                      Novedad Autorizada
                    </span>
                  )}
                </p>
                <p className="text-[11px] opacity-80 mt-0.5 leading-relaxed">
                  En fines de semana y festivos el gimnasio abre en la tarde para entrenamiento libre (sin coach). Marca esta casilla si este coach debe laborar en la tarde por un evento especial.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer shrink-0 bg-white px-3 py-2 rounded-lg border border-slate-300 hover:border-amber-400 shadow-xs transition-colors">
              <input
                type="checkbox"
                checked={Boolean(watchedAuthorizedNovedad)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setValue("authorizedNovedad", checked);
                  if (checked) {
                    handleShiftChange("PM");
                  } else if (watchedShiftType === "PM") {
                    handleShiftChange("AM");
                  }
                }}
                className="w-4 h-4 text-amber-600 border-slate-300 rounded focus:ring-amber-500 cursor-pointer"
              />
              <span className="text-xs font-black text-slate-800 select-none">
                Autorizar Novedad (Turno PM)
              </span>
            </label>
          </div>
        )}

        {/* Bloque 1 de Horarios */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              {isDescanso
                ? "Horario No Aplicable (Día de Descanso)"
                : isPartido
                ? "Horario Bloque 1 (Mañana)"
                : "Horario del Turno"}
            </span>
            <span className="text-[11px] text-slate-400 font-mono font-normal">
              {isDescanso ? "00:00 - 0 Horas" : "Entrada y Salida"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Hora Entrada 1
              </label>
              <input
                type="time"
                disabled={isDescanso}
                {...register("startTime1")}
                className={`w-full px-3 py-2 rounded-lg text-sm font-bold shadow-sm ${
                  isDescanso
                    ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed select-none"
                    : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                }`}
              />
              {errors.startTime1 && (
                <span className="text-red-500 text-xs font-semibold mt-1 block">
                  {errors.startTime1.message}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Hora Salida 1
              </label>
              <input
                type="time"
                disabled={isDescanso}
                {...register("endTime1")}
                className={`w-full px-3 py-2 rounded-lg text-sm font-bold shadow-sm ${
                  isDescanso
                    ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed select-none"
                    : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                }`}
              />
              {errors.endTime1 && (
                <span className="text-red-500 text-xs font-semibold mt-1 block">
                  {errors.endTime1.message}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Bloque 2 de Horarios (Exclusivo para PARTIDO) */}
        {isPartido && (
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900">
              <span className="flex items-center gap-1.5">
                <Split className="w-3.5 h-3.5 text-amber-600" />
                Horario Bloque 2 (Tarde / Coaches)
              </span>
              <span className="text-[11px] text-amber-700 font-mono">
                17:10 a 20:20
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-amber-800 mb-1">
                  Hora Entrada 2
                </label>
                <input
                  type="time"
                  {...register("startTime2")}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
                />
                {errors.startTime2 && (
                  <span className="text-red-500 text-xs font-semibold mt-1 block">
                    {errors.startTime2.message}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-800 mb-1">
                  Hora Salida 2
                </label>
                <input
                  type="time"
                  {...register("endTime2")}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
                />
                {errors.endTime2 && (
                  <span className="text-red-500 text-xs font-semibold mt-1 block">
                    {errors.endTime2.message}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Alerta de restricción para Turnos Partidos */}
        {isPartido && !partidoValidation.allowed && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-3 shadow-xs animate-in fade-in">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm text-red-900">
                Restricción Operativa Action Fitness
              </p>
              <p className="text-xs text-red-700 mt-1 font-semibold leading-relaxed">
                Los turnos partidos solo se laboran de lunes a viernes.
              </p>
              <p className="text-[11px] text-red-600 mt-0.5">
                La fecha seleccionada ({watchedDate}) corresponde a fin de semana o día festivo oficial.
              </p>
            </div>
          </div>
        )}

        {/* Persona que Autoriza */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              Persona que Autoriza *
            </span>
            {isEmployee && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                <Lock className="w-2.5 h-2.5 text-amber-600" /> Asignado por Gerencia
              </span>
            )}
          </label>
          <input
            type="text"
            readOnly={isEmployee}
            placeholder="Ej. Andrés Ramírez (Supervisor)"
            {...register("authorizedBy")}
            className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium shadow-sm transition-all ${
              isEmployee
                ? "bg-slate-100/90 text-slate-600 border border-slate-200 cursor-not-allowed select-none font-semibold"
                : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            }`}
          />
          {errors.authorizedBy && (
            <span className="text-red-500 text-xs font-semibold mt-1 block">
              {errors.authorizedBy.message}
            </span>
          )}
          {isEmployee ? (
            <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <Lock className="w-3 h-3 text-slate-400 shrink-0" />
              Los turnos de colaboradores son autorizados por la Coordinación o Gerencia de sede.
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 mt-1">
              Nombre y cargo del supervisor o gerente que autoriza el turno.
            </p>
          )}
        </div>

        {/* Detección Automática de Festivo o Domingo */}
        <div
          className={`p-4 rounded-xl border transition-all text-xs flex items-center justify-between ${
            isHoliday
              ? "bg-amber-50/90 border-amber-300 text-amber-950 shadow-xs"
              : "bg-slate-50 border-slate-200 text-slate-700"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                isHoliday
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {isHoliday ? (
                <Sparkles className="w-5 h-5 text-white" />
              ) : (
                <Calendar className="w-5 h-5 text-slate-600" />
              )}
            </div>
            <div>
              <div className="font-bold flex items-center gap-2">
                <span className="text-sm">
                  {holidayStatus.holidayName || "Día Hábil Ordinario"}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold bg-white/90 border border-current/20">
                  Auto-detectado
                </span>
              </div>
              <p className="text-[11px] opacity-80 mt-0.5">{holidayStatus.description}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span
              className={`text-xs font-mono font-extrabold px-3 py-1.5 rounded-full ${
                isHoliday
                  ? "bg-amber-200 text-amber-900 border border-amber-300"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {isHoliday ? "1.90x Festivo" : "1.00x Ordinario"}
            </span>
          </div>
        </div>

        {/* Alerta de exceso de horas extras si supera las 2h diarias */}
        {preview && preview.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-3 shadow-xs animate-in fade-in">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">
                Infracción Legal: Máximo 2 Horas Extras Diarias
              </p>
              <p className="text-xs text-red-700 mt-1 leading-relaxed">
                La jornada ingresada tiene <strong>{preview.overtimeHours}h extras</strong> (duración total {preview.formattedDuration}).
                El Código Sustantivo del Trabajo de Colombia (Art. 22 Ley 50 de 1990) prohíbe terminantemente superar 2 horas extras en un solo día laboral.
                Por favor ajusta los horarios antes de guardar.
              </p>
            </div>
          </div>
        )}

        {/* Tarjeta de Cálculo en Tiempo Real */}
        {preview && (
          <div className="mt-4 p-4 rounded-xl bg-slate-900 text-white space-y-3 shadow-md border-l-4 border-amber-500">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                Cálculo en Tiempo Real
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono font-bold">
                {isHoliday ? "1.90x Festivo" : "1.00x Ordinario"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-400 text-[11px]">Tiempo turno:</p>
                <p className="font-bold text-white text-sm">
                  {preview.formattedDuration} ({preview.hoursWorked} hrs)
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-[11px]">Valor hora base:</p>
                <p className="font-bold text-white text-sm">
                  ${preview.hourlyRate.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP
                </p>
                <p className="text-[10px] text-slate-400">
                  Básico: ${activeSalary.toLocaleString("es-CO")}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-[11px]">Ordinarias Diurnas (06:00-19:00):</p>
                <p className="font-semibold text-emerald-400">
                  {preview.regularDayHours}h = ${Math.round(preview.regularDayPayment).toLocaleString("es-CO")}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-[11px]">Recargo Nocturno (19:00-06:00):</p>
                <p className="font-semibold text-indigo-300">
                  {preview.regularNightHours}h (1.35x) = ${Math.round(preview.regularNightPayment).toLocaleString("es-CO")}
                </p>
              </div>
              {preview.overtimeHours > 0 && (
                <div className="col-span-2">
                  <p className="text-slate-400 text-[11px]">Extras (&gt;8h):</p>
                  <p
                    className={`font-semibold ${
                      preview.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS
                        ? "text-red-400 font-bold"
                        : "text-amber-400"
                    }`}
                  >
                    {preview.overtimeHours}h = ${preview.overtimePayment.toLocaleString("es-CO")}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-300 font-bold">Total a Pagar Turno:</span>
              <span className="text-xl font-black text-amber-400 tracking-tight">
                ${preview.totalPayment.toLocaleString("es-CO")} COP
              </span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting ||
            !selectedEmployee ||
            (isPartido && !partidoValidation.allowed) ||
            (isCoach && isWeekendOrHoliday && watchedShiftType === "PM" && !watchedAuthorizedNovedad) ||
            (preview ? preview.overtimeHours > PAYROLL_CONSTANTS.MAX_DAILY_OVERTIME_HOURS : false)
          }
          className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-sm rounded-xl transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting
            ? "Guardando..."
            : isPartido && !partidoValidation.allowed
            ? "Turno no permitido en fin de semana"
            : isCoach && isWeekendOrHoliday && watchedShiftType === "PM" && !watchedAuthorizedNovedad
            ? "Turno PM no permitido (Requiere Autorizar Novedad)"
            : "Guardar Registro de Turno"}
        </button>
      </form>
    </div>
  );
}
