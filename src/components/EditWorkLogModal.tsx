"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Pencil,
  Clock,
  MapPin,
  Calendar,
  AlertCircle,
  Loader2,
  DollarSign,
  Briefcase,
  CheckCircle2,
} from "lucide-react";
import {
  ShiftTypeValue,
  EXACT_SHIFTS,
  getShiftScheduleForDate,
  isColombianHolidayOrSunday,
} from "@/lib/constants";
import { calculateShiftWithTimes, formatMinutesToHours } from "@/lib/calculations";
import { useToast } from "@/components/ToastProvider";

interface LocationItem {
  id: string;
  name: string;
  costCenterCode: string;
}

interface EditWorkLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  workLog: {
    id: string;
    employeeId: string;
    employee?: {
      name: string;
      documentNumber: string;
      role: string;
      baseSalary: number;
    } | null;
    date: string | Date;
    shiftType: ShiftTypeValue;
    startTime1: string;
    endTime1: string;
    startTime2?: string | null;
    endTime2?: string | null;
    locationId?: string | null;
    isHoliday?: boolean;
    hoursWorked?: number;
    totalPayment?: number;
  } | null;
  locations: LocationItem[];
}

export default function EditWorkLogModal({
  isOpen,
  onClose,
  onSuccess,
  workLog,
  locations,
}: EditWorkLogModalProps) {
  const toast = useToast();
  const [shiftType, setShiftType] = useState<ShiftTypeValue>("AM");
  const [startTime1, setStartTime1] = useState<string>("05:00");
  const [endTime1, setEndTime1] = useState<string>("13:00");
  const [startTime2, setStartTime2] = useState<string>("17:10");
  const [endTime2, setEndTime2] = useState<string>("20:20");
  const [locationId, setLocationId] = useState<string>("");
  const [authorizeNovedad, setAuthorizeNovedad] = useState<boolean>(workLog?.shiftType === "PM");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workLog) {
      setShiftType(workLog.shiftType);
      setStartTime1(workLog.startTime1 || "00:00");
      setEndTime1(workLog.endTime1 || "00:00");
      setStartTime2(workLog.startTime2 || "17:10");
      setEndTime2(workLog.endTime2 || "20:20");
      setLocationId(workLog.locationId || (locations[0]?.id ?? ""));
      setAuthorizeNovedad(workLog.shiftType === "PM");
      setError(null);
    }
  }, [workLog, locations]);

  const handleShiftTypeChange = (newType: ShiftTypeValue) => {
    setShiftType(newType);
    if (!workLog) return;
    const defaultSchedule = getShiftScheduleForDate(newType, workLog.date);
    setStartTime1(defaultSchedule.startTime1);
    setEndTime1(defaultSchedule.endTime1);
    if (newType === "PARTIDO") {
      setStartTime2(defaultSchedule.startTime2 || "17:10");
      setEndTime2(defaultSchedule.endTime2 || "20:20");
    }
  };

  const isPartido = shiftType === "PARTIDO";
  const isDescanso = shiftType === "DESCANSO";

  const holidayCheck = useMemo(() => {
    if (!workLog) return { isHoliday: false, isSaturday: false, isSunday: false };
    return isColombianHolidayOrSunday(workLog.date);
  }, [workLog]);
  const isHoliday = holidayCheck.isHoliday;
  const isWeekendOrHoliday = holidayCheck.isSaturday || holidayCheck.isSunday || holidayCheck.isHoliday;
  const isCoach = workLog?.employee?.role === "COACH" || workLog?.employee?.role === "COACH_PRO";

  const preview = useMemo(() => {
    if (!workLog) return null;
    const salary = workLog.employee?.baseSalary || 1750905;
    if (isDescanso) {
      return {
        hoursWorked: 0,
        formattedDuration: "0 horas",
        totalPayment: 0,
        regularHours: 0,
        regularNightHours: 0,
      };
    }
    return calculateShiftWithTimes(
      salary,
      startTime1,
      endTime1,
      isPartido ? startTime2 : null,
      isPartido ? endTime2 : null,
      isHoliday
    );
  }, [workLog, isDescanso, isPartido, startTime1, endTime1, startTime2, endTime2, isHoliday]);

  if (!isOpen || !workLog) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/work-logs/${workLog.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shiftType,
          startTime1: isDescanso ? "00:00" : startTime1,
          endTime1: isDescanso ? "00:00" : endTime1,
          startTime2: isPartido ? startTime2 : null,
          endTime2: isPartido ? endTime2 : null,
          locationId: locationId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ocurrió un error al actualizar el turno, intenta de nuevo");
      }

      toast.success("¡Turno actualizado exitosamente!");
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const formattedDate = new Date(workLog.date).toLocaleDateString("es-CO", {
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95">
        {/* Cabecera */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b-2 border-amber-500 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white tracking-wide truncate">
                Editar Turno Laboral
              </h3>
              <p className="text-[10px] text-slate-400 capitalize truncate">
                {formattedDate}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Datos del Colaborador */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Colaborador:</span>
              <span className="font-bold text-slate-900">{workLog.employee?.name || "N/A"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Cédula:</span>
              <span className="font-mono font-bold text-slate-800">
                {workLog.employee?.documentNumber || "N/A"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Cargo / Rol:</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-200 text-slate-800">
                {workLog.employee?.role || "COACH"}
              </span>
            </div>
          </div>

          {/* Tipo de Turno */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              Tipo de Turno *
            </label>
            <select
              value={shiftType}
              onChange={(e) => handleShiftTypeChange(e.target.value as ShiftTypeValue)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs cursor-pointer"
            >
              <option value="AM">
                AM ({isWeekendOrHoliday ? "07:00 a 13:00 - Fin de Semana" : "05:00 a 13:00"})
              </option>
              {(!isCoach || !isWeekendOrHoliday || authorizeNovedad) ? (
                <option value="PM">
                  PM ({isWeekendOrHoliday ? "13:00 a 21:00 - Novedad FDS" : "13:00 a 21:00"})
                </option>
              ) : (
                <option value="PM" disabled className="text-slate-400 bg-slate-100">
                  PM (Bloqueado FDS - Requiere Autorizar Novedad)
                </option>
              )}
              {(!isCoach || !isWeekendOrHoliday) && (
                <option value="INTERMEDIO">INTERMEDIO (10:00 a 18:00)</option>
              )}
              {(!isCoach || !isWeekendOrHoliday) && (
                <option value="PARTIDO">PARTIDO (Doble Bloque)</option>
              )}
              <option value="DESCANSO">DESCANSO (Día Libre)</option>
            </select>

            {isCoach && isWeekendOrHoliday && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-amber-950">Horario FDS: Solo AM (07:00 - 13:00)</p>
                  <p className="text-[10px] text-amber-800">Marca para habilitar PM por evento especial.</p>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={authorizeNovedad}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAuthorizeNovedad(checked);
                      if (checked) {
                        handleShiftTypeChange("PM");
                      } else if (shiftType === "PM") {
                        handleShiftTypeChange("AM");
                      }
                    }}
                    className="w-4 h-4 text-amber-600 rounded cursor-pointer"
                  />
                  <span className="text-xs font-bold text-slate-800">Autorizar Novedad</span>
                </label>
              </div>
            )}
          </div>

          {/* Horario Bloque 1 */}
          {!isDescanso && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isPartido ? "Primer Bloque (Mañana)" : "Horario de Trabajo"}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-500 block mb-0.5">Entrada:</span>
                    <input
                      type="time"
                      required
                      value={startTime1}
                      onChange={(e) => setStartTime1(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-slate-500 block mb-0.5">Salida:</span>
                    <input
                      type="time"
                      required
                      value={endTime1}
                      onChange={(e) => setEndTime1(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Horario Bloque 2 (Solo PARTIDO) */}
              {isPartido && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Segundo Bloque (Tarde / Noche)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 block mb-0.5">Entrada:</span>
                      <input
                        type="time"
                        required
                        value={startTime2}
                        onChange={(e) => setStartTime2(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 block mb-0.5">Salida:</span>
                      <input
                        type="time"
                        required
                        value={endTime2}
                        onChange={(e) => setEndTime2(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sede del Turno */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Sede Asignada al Turno *
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs cursor-pointer"
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} — Centro de Costos: {loc.costCenterCode}
                </option>
              ))}
            </select>
          </div>

          {/* Previsualización en Tiempo Real */}
          {preview && (
            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-950">Duración recalculada:</span>
                <span className="font-bold text-amber-900">{preview.formattedDuration} ({preview.hoursWorked} hrs)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-950">Liquidación estimada:</span>
                <span className="font-mono font-black text-amber-950 text-sm">
                  ${preview.totalPayment.toLocaleString("es-CO")} COP
                </span>
              </div>
            </div>
          )}

          {/* Botones */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 text-xs font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>Guardar Cambios</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
