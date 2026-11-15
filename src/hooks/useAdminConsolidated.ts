"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/ToastProvider";
import { EmployeeMetric, LocationOption, PeriodStatusItem } from "@/types/admin";

export const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

export function useAdminConsolidated() {
  const router = useRouter();
  const toast = useToast();
  const { data: session, status } = useSession();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("ALL");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");
  const [selectedPeriod, setSelectedPeriod] = useState<"ALL" | "Q1" | "Q2">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [data, setData] = useState<EmployeeMetric[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);

  // Estados de Cierre de Quincena
  const [periodStatusQ1, setPeriodStatusQ1] = useState<PeriodStatusItem | null>(null);
  const [periodStatusQ2, setPeriodStatusQ2] = useState<PeriodStatusItem | null>(null);
  const [isPeriodActionLoading, setIsPeriodActionLoading] = useState<boolean>(false);

  const activePeriodCodeType: "Q1" | "Q2" =
    selectedPeriod === "Q2" ? "Q2" : selectedPeriod === "Q1" ? "Q1" : now.getDate() > 15 ? "Q2" : "Q1";

  const currentPeriodStatus = activePeriodCodeType === "Q2" ? periodStatusQ2 : periodStatusQ1;

  // Cargar sedes
  useEffect(() => {
    fetch("/api/locations")
      .then((res) => res.json())
      .then((json) => {
        if (Array.isArray(json)) setLocations(json);
      })
      .catch((err) => console.error("Error al cargar sedes:", err));
  }, []);

  // Consultar solicitudes pendientes
  const fetchPendingCount = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pending-users");
      const json = await res.json();
      if (json && typeof json.count === "number") {
        setPendingCount(json.count);
      }
    } catch {
      // Silencioso
    }
  }, []);

  // Consultar estados de quincena
  const fetchPeriodStatuses = useCallback(async () => {
    try {
      const [resQ1, resQ2] = await Promise.all([
        fetch(`/api/admin/close-period?year=${selectedYear}&month=${selectedMonth}&periodType=Q1`, { cache: "no-store" }),
        fetch(`/api/admin/close-period?year=${selectedYear}&month=${selectedMonth}&periodType=Q2`, { cache: "no-store" }),
      ]);
      if (resQ1.ok) {
        const q1 = await resQ1.json();
        setPeriodStatusQ1(q1);
      }
      if (resQ2.ok) {
        const q2 = await resQ2.json();
        setPeriodStatusQ2(q2);
      }
    } catch (err) {
      console.error("Error al consultar auditoría de quincenas:", err);
    }
  }, [selectedYear, selectedMonth]);

  const activeRequestRef = useRef<number>(0);

  // Consultar consolidado con prevención de condiciones de carrera
  const fetchConsolidatedData = useCallback(async () => {
    setLoading(true);
    const requestId = Date.now();
    activeRequestRef.current = requestId;

    try {
      const locParam = selectedLocationId && selectedLocationId !== "ALL" ? `&locationId=${selectedLocationId}` : "";
      const roleParam = selectedRole && selectedRole !== "ALL" ? `&role=${selectedRole}` : "";
      const periodParam = `&period=${selectedPeriod}`;
      const res = await fetch(
        `/api/admin/consolidated?year=${selectedYear}&month=${selectedMonth}${locParam}${roleParam}${periodParam}&_t=${requestId}`,
        { cache: "no-store" }
      );
      if (res.status === 401 || res.status === 403) {
        router.push("/login?callbackUrl=/admin");
        return;
      }
      const json = await res.json();

      if (activeRequestRef.current !== requestId) return;

      if (json && Array.isArray(json.consolidated)) {
        setData(json.consolidated);
      } else {
        setData([]);
      }
    } catch (err) {
      console.error("Error al cargar consolidado:", err);
      if (activeRequestRef.current === requestId) {
        setData([]);
      }
    } finally {
      if (activeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [selectedYear, selectedMonth, selectedLocationId, selectedRole, selectedPeriod, router]);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "ADMIN") {
      fetchConsolidatedData();
      fetchPendingCount();
      fetchPeriodStatuses();
    }
  }, [status, session, fetchConsolidatedData, fetchPendingCount, fetchPeriodStatuses]);

  // Cierre / Reapertura de Quincena
  const handleToggleClosePeriod = async (targetPeriodType?: "Q1" | "Q2") => {
    const periodToToggle = targetPeriodType || activePeriodCodeType;
    const targetStatus = periodToToggle === "Q2" ? periodStatusQ2 : periodStatusQ1;

    if (targetStatus?.status === "PAGADA") {
      alert("Esta quincena ya está en estado PAGADA y es inmutable. No se puede reabrir.");
      return;
    }

    const isClosed = targetStatus?.status === "CERRADA";
    const periodName = periodToToggle === "Q1" ? "Quincena 1 (01 al 15)" : "Quincena 2 (16 al Fin)";
    const monthNameCurrent = MONTHS.find((m) => m.value === selectedMonth)?.label || "Mes";
    const fullPeriodLabel = `${periodName} de ${monthNameCurrent} ${selectedYear}`;

    const confirmMsg = isClosed
      ? `¿Estás seguro de REABRIR la ${fullPeriodLabel}?\n\nLos coordinadores y empleados podrán volver a registrar y modificar turnos.`
      : `⚠️ ACCIÓN CRÍTICA DE GERENCIA:\n\n¿Estás seguro de CERRAR y BLOQUEAR la ${fullPeriodLabel}?\n\n• La quincena pasará a estado: 🔴 CERRADA (Pendiente de Pago).\n• Se bloquearán todas las adiciones, ediciones y eliminaciones de turnos (HTTP 403 Forbidden).\n• Quedará registro de auditoría legal con tu usuario (${session?.user?.email}) y la fecha y hora de cierre.`;

    if (!window.confirm(confirmMsg)) return;

    setIsPeriodActionLoading(true);
    try {
      const res = await fetch("/api/admin/close-period", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth,
          periodType: periodToToggle,
          action: isClosed ? "REOPEN" : "CLOSE",
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Error al procesar el cambio de estado de la quincena");
      }

      alert(resData.message || (isClosed ? "Quincena reabierta exitosamente" : "Quincena cerrada exitosamente"));
      await Promise.all([fetchPeriodStatuses(), fetchConsolidatedData()]);
    } catch (err: any) {
      alert(err.message || "Error al procesar la quincena");
    } finally {
      setIsPeriodActionLoading(false);
    }
  };

  // Marcar como pagada
  const handleMarkAsPaidAdmin = async (targetPeriodType?: "Q1" | "Q2") => {
    const periodToPay = targetPeriodType || activePeriodCodeType;
    const targetStatus = periodToPay === "Q2" ? periodStatusQ2 : periodStatusQ1;
    if (targetStatus?.status !== "CERRADA") {
      alert("Solo se pueden marcar como pagadas las quincenas que están en estado CERRADA.");
      return;
    }

    const periodName = periodToPay === "Q1" ? "Quincena 1 (01 al 15)" : "Quincena 2 (16 al Fin)";
    const monthNameCurrent = MONTHS.find((m) => m.value === selectedMonth)?.label || "Mes";
    const fullPeriodLabel = `${periodName} de ${monthNameCurrent} ${selectedYear}`;

    const confirmMsg = `¿Estás seguro de marcar la ${fullPeriodLabel} como PAGADA?\n\n⚠️ ACCIÓN DEFINITIVA:\n• El estado pasará a: ✅ Pagada (Inmutable).\n• Se congelará la nómina para efectos contables y NO podrá ser reabierta.`;

    if (!window.confirm(confirmMsg)) return;

    setIsPeriodActionLoading(true);
    try {
      const targetId = targetStatus.id || `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${periodToPay}`;
      const res = await fetch(`/api/payroll-periods/${targetId}/pay`, {
        method: "POST",
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Error al marcar la quincena como pagada");
      }

      alert(resData.message || "Quincena marcada como PAGADA e inmutable exitosamente.");
      await Promise.all([fetchPeriodStatuses(), fetchConsolidatedData()]);
    } catch (err: any) {
      alert(err.message || "Error al procesar el pago");
    } finally {
      setIsPeriodActionLoading(false);
    }
  };

  // Eliminar turno
  const handleDeleteWorkLog = async (logId: string) => {
    const confirmDelete = window.confirm(
      "¿Estás seguro de eliminar este turno laboral? Esta acción no se puede deshacer."
    );
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/work-logs/${logId}`, {
        method: "DELETE",
      });
      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Ocurrió un error al eliminar el turno, intenta de nuevo");
      }
      toast.success("¡Turno eliminado exitosamente!");
      fetchConsolidatedData();
    } catch (err: any) {
      const msg = err.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error, intenta de nuevo";
      toast.error(msg);
    }
  };

  // Filtrado en tiempo real
  const filteredData = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return list;

    return list.filter((item) => {
      const name = (item?.employee?.name || "").toLowerCase();
      const doc = (item?.employee?.documentNumber || "").toLowerCase();
      return name.includes(q) || doc.includes(q);
    });
  }, [data, searchQuery]);

  // Selector unificado de períodos
  const periodOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [];
    const yearList = [2027, 2026, 2025];
    for (const y of yearList) {
      for (let m = 12; m >= 1; m--) {
        const monthObj = MONTHS.find((item) => item.value === m);
        const mLabel = monthObj ? monthObj.label : `Mes ${m}`;
        options.push(
          { value: `${y}-${m}-Q1`, label: `${mLabel} ${y} • 1ª Quincena (01-15)` },
          { value: `${y}-${m}-Q2`, label: `${mLabel} ${y} • 2ª Quincena (16-Fin)` },
          { value: `${y}-${m}-ALL`, label: `${mLabel} ${y} • Mes Completo` }
        );
      }
    }
    return options;
  }, []);

  const monthName = MONTHS.find((m) => m.value === selectedMonth)?.label || "Mes";
  const monthLabel = `${monthName} ${selectedYear}`;

  const selectedLocation = locations.find((l) => l.id === selectedLocationId);
  const locationLabel = selectedLocation
    ? `${selectedLocation.name.toUpperCase()} (C.C. ${selectedLocation.costCenterCode})`
    : "TODAS LAS SEDES (BARRANQUILLA)";

  const displayData = filteredData || [];

  const totalNominaMes = displayData.reduce(
    (acc, item) =>
      acc +
      (item?.workLogs?.length
        ? item.workLogs.reduce((wAcc: number, log: any) => wAcc + (log.totalPayment || 0), 0)
        : item?.metrics?.totalPayment || 0),
    0
  );
  const totalHorasMes = displayData.reduce(
    (acc, item) =>
      acc +
      (item?.workLogs?.length
        ? item.workLogs.reduce((wAcc: number, log: any) => wAcc + (log.hoursWorked || 0), 0)
        : item?.metrics?.totalHoursWorked || 0),
    0
  );
  const totalHorasExtrasMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalOvertimeHours || 0), 0);
  const totalHorasFestivasMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalHolidayHours || 0), 0);

  const divisorPeriodo = selectedPeriod === "ALL" ? 1 : 2;
  const totalBasicoEstimado = displayData.reduce(
    (acc, item) => acc + Math.round((item?.employee?.baseSalary || 0) / divisorPeriodo),
    0
  );
  const totalNominaEstimada = totalBasicoEstimado + totalNominaMes;
  const activeEmployeesCount = displayData.filter((i) => i?.employee?.isActive !== false).length;

  return {
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    locations,
    selectedLocationId,
    setSelectedLocationId,
    selectedRole,
    setSelectedRole,
    selectedPeriod,
    setSelectedPeriod,
    searchQuery,
    setSearchQuery,
    data,
    displayData,
    loading,
    setLoading,
    pendingCount,
    periodStatusQ1,
    periodStatusQ2,
    isPeriodActionLoading,
    activePeriodCodeType,
    currentPeriodStatus,
    monthLabel,
    locationLabel,
    periodOptions,
    totalNominaMes,
    totalHorasMes,
    totalHorasExtrasMes,
    totalHorasFestivasMes,
    totalBasicoEstimado,
    totalNominaEstimada,
    activeEmployeesCount,
    fetchConsolidatedData,
    fetchPendingCount,
    fetchPeriodStatuses,
    handleToggleClosePeriod,
    handleMarkAsPaidAdmin,
    handleDeleteWorkLog,
  };
}
