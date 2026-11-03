"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Users,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  Briefcase,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
  FileSpreadsheet,
  FileText,
  ReceiptText,
  Search,
  X,
  Lock,
  Unlock,
  CheckCircle,
  CheckCircle2,
} from "lucide-react";
import { formatMinutesToHours } from "@/lib/calculations";
import { generatePayrollPDF } from "@/lib/pdf";
import PaySlipModal from "@/components/PaySlipModal";
import QuincenalPayrollView from "@/components/QuincenalPayrollView";
import PendingRequestsView from "@/components/PendingRequestsView";
import BulkEmployeeUploadModal from "@/components/BulkEmployeeUploadModal";
import EditEmployeeModal from "@/components/EditEmployeeModal";
import EditWorkLogModal from "@/components/EditWorkLogModal";
import EmployeeProfile360Modal from "@/components/EmployeeProfile360Modal";
import ExecutiveAnalyticsDashboard from "@/components/ExecutiveAnalyticsDashboard";
import { useToast } from "@/components/ToastProvider";
import { UserCheck, Upload, MapPin, Pencil, Trash2, Eye } from "lucide-react";

interface EmployeeMetric {
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    email?: string | null;
    user?: { email?: string | null; status?: string } | null;
    role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
    baseSalary: number;
    isActive?: boolean;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  };
  metrics: {
    totalHoursWorked: number;
    totalOvertimeHours: number;
    totalHolidayHours: number;
    totalPayment: number;
    shiftsCount: number;
  };
  workLogs: Array<{
    id: string;
    employeeId: string;
    date: string;
    shiftType: "AM" | "PM" | "PARTIDO" | "INTERMEDIO";
    startTime1: string;
    endTime1: string;
    startTime2?: string | null;
    endTime2?: string | null;
    authorizedBy: string;
    hoursWorked: number;
    isHoliday: boolean;
    isClosed?: boolean;
    totalPayment: number;
    createdAt: string;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  }>;
}

const MONTHS = [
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

const YEARS = [2025, 2026, 2027];

export default function AdminPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login?callbackUrl=/admin");
    },
  });

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [locations, setLocations] = useState<Array<{ id: string; name: string; costCenterCode: string }>>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("ALL");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");
  const [selectedPeriod, setSelectedPeriod] = useState<"ALL" | "Q1" | "Q2">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [data, setData] = useState<EmployeeMetric[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState<string | null>(null);

  // Modal de Perfil 360 del colaborador
  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);

  // Modal de desprendible Action Fitness
  const [paySlipEmployee, setPaySlipEmployee] = useState<EmployeeMetric | null>(null);

  // Modal de edición de empleado (salario, sede, activo/inactivo)
  const [editingEmployee, setEditingEmployee] = useState<EmployeeMetric["employee"] | null>(null);

  // Modal de edición de turno laboral
  const [editingWorkLog, setEditingWorkLog] = useState<{ log: any; employee: any } | null>(null);

  // Modal de Carga Masiva Excel
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState<boolean>(false);

  // Estado y Auditoría de Cierre de Quincena (PayrollPeriod)
  const [periodStatusQ1, setPeriodStatusQ1] = useState<any | null>(null);
  const [periodStatusQ2, setPeriodStatusQ2] = useState<any | null>(null);
  const [isPeriodActionLoading, setIsPeriodActionLoading] = useState<boolean>(false);

  const activePeriodCodeType: "Q1" | "Q2" =
    selectedPeriod === "Q2" ? "Q2" : selectedPeriod === "Q1" ? "Q1" : now.getDate() > 15 ? "Q2" : "Q1";

  const currentPeriodStatus = activePeriodCodeType === "Q2" ? periodStatusQ2 : periodStatusQ1;

  const fetchPeriodStatuses = async () => {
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
  };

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

  const handleDeleteWorkLog = async (logId: string) => {
    const confirmDelete = window.confirm(
      "¿Estás seguro de eliminar este turno laboral? Esta acción no se puede deshacer."
    );
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/work-logs/${logId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ocurrió un error al eliminar el turno, intenta de nuevo");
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

  // Selector de vista: Trabajo Suplementario Mensual vs Nómina Quincenal vs Solicitudes Pendientes
  const [activeView, setActiveView] = useState<
    "CONSOLIDADO_MENSUAL" | "NOMINA_QUINCENAL" | "SOLICITUDES_PENDIENTES"
  >("CONSOLIDADO_MENSUAL");

  const [pendingCount, setPendingCount] = useState<number>(0);

  // Cargar lista de Sedes de Barranquilla
  useEffect(() => {
    fetch("/api/locations")
      .then((res) => res.json())
      .then((json) => {
        if (Array.isArray(json)) setLocations(json);
      })
      .catch((err) => console.error("Error al cargar sedes:", err));
  }, []);

  // Consulta de solicitudes pendientes para mostrar la burbuja de notificación
  const fetchPendingCount = async () => {
    try {
      const res = await fetch("/api/admin/pending-users");
      const json = await res.json();
      if (json && typeof json.count === "number") {
        setPendingCount(json.count);
      }
    } catch (err) {
      // Silencioso
    }
  };

  // Protección de Rol ADMIN: si es EMPLEADO, redirige al login con error
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.push("/login?callbackUrl=/admin&error=AccessDenied");
    }
  }, [status, session, router]);

  const activeRequestRef = useRef<number>(0);

  const fetchConsolidatedData = async () => {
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

      // Descartar si llegó una petición más reciente para evitar sobreescritura de estado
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
  };

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "ADMIN") {
      fetchConsolidatedData();
      fetchPendingCount();
      fetchPeriodStatuses();
    }
  }, [status, session, selectedMonth, selectedYear, selectedLocationId, selectedRole, selectedPeriod]);

  // Filtrado en tiempo real por nombre o cédula
  // REGLA DE LOS HOOKS: Todos los hooks deben ejecutarse antes de cualquier return condicional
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

  if (status === "loading" || (status === "authenticated" && session?.user?.role !== "ADMIN")) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">Verificando permisos de Gerente...</p>
        </div>
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedEmployeeId((prev) => (prev === id ? null : id));
  };

  const monthName = MONTHS.find((m) => m.value === selectedMonth)?.label || "Mes";
  const monthLabel = `${monthName} ${selectedYear}`;

  const flattenedWorkLogs = (Array.isArray(data) ? data : []).flatMap((item) =>
    (Array.isArray(item?.workLogs) ? item.workLogs : []).map((log) => ({
      ...log,
      employee: item.employee,
    }))
  );

  const selectedLocation = locations.find((l) => l.id === selectedLocationId);
  const locationLabel = selectedLocation
    ? `${selectedLocation.name.toUpperCase()} (C.C. ${selectedLocation.costCenterCode})`
    : "TODAS LAS SEDES (BARRANQUILLA)";

  const handleDownloadPDF = () => {
    if (flattenedWorkLogs.length === 0) {
      toast.error("No hay turnos registrados en este mes para generar el PDF.");
      return;
    }
    toast.success("Descargando desprendible...");
    generatePayrollPDF(flattenedWorkLogs as any, monthLabel, locationLabel);
  };

  // La tabla y métricas muestran los datos filtrados en tiempo real
  const displayData = filteredData || [];

  const totalNominaMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalPayment || 0), 0);
  const totalHorasMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalHoursWorked || 0), 0);
  const totalHorasExtrasMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalOvertimeHours || 0), 0);
  const totalHorasFestivasMes = displayData.reduce((acc, item) => acc + (item?.metrics?.totalHolidayHours || 0), 0);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "COACH_PRO":
        return "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs";
      case "COACH":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "ASEADOR":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "ASESOR":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <main className="bg-slate-50 min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Barra Superior de Control y Exportación */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-colors cursor-pointer"
              title="Volver al Registro de Turnos"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  Gestión de Nómina y Turnos
                </h1>
                {currentPeriodStatus?.status === "PAGADA" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white shadow-xs">
                    ✅ Pagada
                  </span>
                ) : currentPeriodStatus?.status === "CERRADA" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-600 text-white shadow-xs">
                    🔴 Cerrada
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white shadow-xs">
                    🟢 En Curso
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {locationLabel} • Período {monthLabel} {selectedYear}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Barra de Búsqueda por Nombre o Cédula */}
            <div className="relative flex items-center bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all w-full sm:w-64 md:w-72">
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-1.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre o cédula..."
                className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-0.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors shrink-0 ml-1 cursor-pointer"
                  title="Borrar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filtro Multi-Sede Barranquilla */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300">
              <MapPin className="w-4 h-4 text-amber-500 ml-1.5" />
              <select
                value={selectedLocationId}
                onChange={(e) => {
                  setSelectedLocationId(e.target.value);
                  setLoading(true);
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Todas las Sedes (Barranquilla)</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} (C.C. {loc.costCenterCode})
                  </option>
                ))}
              </select>
            </div>

            {/* Selectores de Período */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300">
              <Calendar className="w-4 h-4 text-slate-400 ml-1.5" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <span className="text-slate-300">|</span>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Selector de Rol (Fase 1: COACH y COACH_PRO) */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300">
              <Briefcase className="w-4 h-4 text-slate-400 ml-1.5" />
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Todos los Roles Activos</option>
                <option value="COACH">COACH</option>
                <option value="COACH_PRO">COACH PRO</option>
              </select>
            </div>

            {/* Selector de Quincena (1, 2 o Mes Completo) */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300">
              <Clock className="w-4 h-4 text-slate-400 ml-1.5" />
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as "ALL" | "Q1" | "Q2")}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Mes Completo</option>
                <option value="Q1">Quincena 1 (01 al 15)</option>
                <option value="Q2">Quincena 2 (16 al Fin)</option>
              </select>
            </div>

            {/* Botón Descargar Excel */}
            <a
              href={`/api/export?month=${selectedMonth}&year=${selectedYear}&locationId=${selectedLocationId}&period=${selectedPeriod}`}
              download
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Descargar Excel</span>
            </a>

            {/* Botón Descargar PDF */}
            <button
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Descargar PDF</span>
            </button>

            {/* Botón Carga Masiva Excel */}
            <button
              onClick={() => setIsBulkUploadOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Carga Masiva Excel</span>
            </button>
          </div>
        </div>

        {/* Banner de Auditoría ERP y Bloqueo de Quincena */}
        <div
          className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-xs ${
            currentPeriodStatus?.status === "PAGADA"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-950"
              : currentPeriodStatus?.status === "CERRADA"
              ? "bg-amber-500/10 border-amber-500/30 text-amber-950"
              : "bg-blue-500/10 border-blue-500/20 text-slate-900"
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                currentPeriodStatus?.status === "PAGADA"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : currentPeriodStatus?.status === "CERRADA"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                  : "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              }`}
            >
              {currentPeriodStatus?.status === "PAGADA" ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : currentPeriodStatus?.status === "CERRADA" ? (
                <Lock className="w-5 h-5" />
              ) : (
                <Unlock className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900">
                  Control de Cierre ERP: {selectedPeriod === "ALL" ? `Mes Completo (${activePeriodCodeType})` : selectedPeriod === "Q1" ? "Quincena 1 (01 al 15)" : "Quincena 2 (16 al Fin)"} ({monthLabel})
                </span>
                {currentPeriodStatus?.status === "PAGADA" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-600 text-white shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-200" />
                    ✅ Pagada (Inmutable)
                  </span>
                ) : currentPeriodStatus?.status === "CERRADA" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-600 text-white shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    🔴 CERRADA (Pendiente de Pago)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-600 text-white shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-blue-200 animate-pulse" />
                    🟢 EN CURSO (Abierta para edición)
                  </span>
                )}
                <span className="text-[11px] font-mono px-2 py-0.5 bg-slate-200/80 text-slate-700 rounded font-bold">
                  {currentPeriodStatus?.periodCode || `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${activePeriodCodeType}`}
                </span>
              </div>

              {/* Registro de Auditoría */}
              <div className="text-xs mt-1">
                {currentPeriodStatus?.status === "PAGADA" ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-emerald-950">
                    <span className="font-semibold">
                      🔒 Quincena pagada e inmutable contablemente. API y turnos blindados contra cualquier modificación (403 Forbidden).
                    </span>
                    {currentPeriodStatus.paidByEmail && (
                      <span className="bg-white/80 border border-emerald-300 px-2 py-0.5 rounded text-[11px] font-bold text-emerald-800">
                        💳 Pagado por: {currentPeriodStatus.paidByEmail}
                      </span>
                    )}
                    {currentPeriodStatus.paidAt && (
                      <span className="bg-white/80 border border-emerald-300 px-2 py-0.5 rounded text-[11px] font-bold text-emerald-800">
                        📅 Fecha Pago: {new Date(currentPeriodStatus.paidAt).toLocaleString("es-CO", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    )}
                    {currentPeriodStatus.closedByEmail && (
                      <span className="bg-white/80 border border-emerald-300 px-2 py-0.5 rounded text-[11px] font-medium text-emerald-800">
                        🔒 Cerrado por: {currentPeriodStatus.closedByEmail}
                      </span>
                    )}
                  </div>
                ) : currentPeriodStatus?.status === "CERRADA" ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-amber-950">
                    <span className="font-semibold">
                      🔒 Período bloqueado. No se permite crear, editar o eliminar turnos (403 Forbidden).
                    </span>
                    <span className="bg-white/80 border border-amber-300 px-2 py-0.5 rounded text-[11px] font-bold text-amber-800">
                      👤 Auditor: {currentPeriodStatus.closedByEmail || "Gerente"}
                    </span>
                    {currentPeriodStatus.closedAt && (
                      <span className="bg-white/80 border border-amber-300 px-2 py-0.5 rounded text-[11px] font-bold text-amber-800">
                        📅 Fecha: {new Date(currentPeriodStatus.closedAt).toLocaleString("es-CO", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    )}
                    {currentPeriodStatus.reopenedByEmail && (
                      <span className="bg-white/80 border border-amber-300 px-2 py-0.5 rounded text-[11px] font-bold text-amber-800">
                        🔄 Reabierto previamente por: {currentPeriodStatus.reopenedByEmail}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-slate-700 flex flex-wrap items-center gap-2">
                    <span>
                      Los colaboradores y coordinadores pueden registrar y modificar turnos.
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Para congelar la liquidación contable definitiva, presiona &quot;Cerrar Quincena&quot;.
                    </span>
                    {currentPeriodStatus?.reopenedByEmail && (
                      <span className="bg-white/80 border border-blue-200 px-2 py-0.5 rounded text-[11px] font-bold text-blue-800">
                        🔄 Última reapertura: {currentPeriodStatus.reopenedByEmail}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Botones de Acción de Cierre / Reapertura / Pago */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
            {selectedPeriod === "ALL" && (
              <div className="flex items-center gap-1.5 text-xs mr-2">
                <button
                  type="button"
                  onClick={() => periodStatusQ1?.status !== "PAGADA" && handleToggleClosePeriod("Q1")}
                  disabled={isPeriodActionLoading || periodStatusQ1?.status === "PAGADA"}
                  className={`px-2.5 py-1.5 rounded-lg font-bold border transition-all text-[11px] ${
                    periodStatusQ1?.status === "PAGADA"
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300 cursor-not-allowed"
                      : periodStatusQ1?.status === "CERRADA"
                      ? "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200 cursor-pointer"
                      : "bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 cursor-pointer"
                  }`}
                  title={periodStatusQ1?.status === "PAGADA" ? "Q1 Pagada e inmutable" : "Cambiar estado de Quincena 1"}
                >
                  Q1: {periodStatusQ1?.status === "PAGADA" ? "✅ Pagada" : periodStatusQ1?.status === "CERRADA" ? "🔴 Cerrada" : "🟢 Abierta"}
                </button>
                <button
                  type="button"
                  onClick={() => periodStatusQ2?.status !== "PAGADA" && handleToggleClosePeriod("Q2")}
                  disabled={isPeriodActionLoading || periodStatusQ2?.status === "PAGADA"}
                  className={`px-2.5 py-1.5 rounded-lg font-bold border transition-all text-[11px] ${
                    periodStatusQ2?.status === "PAGADA"
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300 cursor-not-allowed"
                      : periodStatusQ2?.status === "CERRADA"
                      ? "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200 cursor-pointer"
                      : "bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 cursor-pointer"
                  }`}
                  title={periodStatusQ2?.status === "PAGADA" ? "Q2 Pagada e inmutable" : "Cambiar estado de Quincena 2"}
                >
                  Q2: {periodStatusQ2?.status === "PAGADA" ? "✅ Pagada" : periodStatusQ2?.status === "CERRADA" ? "🔴 Cerrada" : "🟢 Abierta"}
                </button>
              </div>
            )}

            {currentPeriodStatus?.status === "PAGADA" ? (
              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-black border border-emerald-300 cursor-not-allowed shadow-xs"
                title="Una quincena pagada es inmutable y no se puede reabrir"
              >
                <Lock className="w-4 h-4 text-emerald-700" />
                <span>Inmutable (Pagada)</span>
              </span>
            ) : currentPeriodStatus?.status === "CERRADA" ? (
              <>
                <button
                  onClick={() => handleMarkAsPaidAdmin()}
                  disabled={isPeriodActionLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                  title="Marcar nómina como PAGADA e inmutable para contabilidad"
                >
                  <CheckCircle className="w-4 h-4 text-white" />
                  <span>{isPeriodActionLoading ? "Procesando..." : `Marcar como Pagada (${activePeriodCodeType})`}</span>
                </button>

                <button
                  onClick={() => handleToggleClosePeriod()}
                  disabled={isPeriodActionLoading}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 transition-all cursor-pointer shadow-xs"
                >
                  <Unlock className="w-4 h-4 text-amber-700" />
                  <span>{isPeriodActionLoading ? "Procesando..." : `Reabrir Quincena (${activePeriodCodeType})`}</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => handleToggleClosePeriod()}
                disabled={isPeriodActionLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-red-600/30 transition-all cursor-pointer"
              >
                <Lock className="w-4 h-4 text-white" />
                <span>{isPeriodActionLoading ? "Procesando..." : `Cerrar Quincena (${activePeriodCodeType})`}</span>
              </button>
            )}
          </div>
        </div>

        {/* Pestañas de Navegación Gerencial */}
        <div className="flex flex-wrap border-b border-slate-200 gap-2 bg-white px-5 py-2.5 rounded-xl border shadow-xs">
          <button
            onClick={() => setActiveView("NOMINA_QUINCENAL")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeView === "NOMINA_QUINCENAL"
                ? "bg-slate-900 text-amber-400 font-extrabold shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <ReceiptText className="w-4 h-4" />
            <span>Generar Nómina Quincenal (Toda la Empresa)</span>
          </button>

          <button
            onClick={() => setActiveView("CONSOLIDADO_MENSUAL")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeView === "CONSOLIDADO_MENSUAL"
                ? "bg-slate-900 text-amber-400 font-extrabold shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Trabajo Suplementario y Turnos (Mensual)</span>
          </button>

          <button
            onClick={() => setActiveView("SOLICITUDES_PENDIENTES")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeView === "SOLICITUDES_PENDIENTES"
                ? "bg-slate-900 text-amber-400 font-extrabold shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Solicitudes Pendientes</span>
            {pendingCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-extrabold ${
                  activeView === "SOLICITUDES_PENDIENTES"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-amber-500 text-white"
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        {activeView === "NOMINA_QUINCENAL" ? (
          <QuincenalPayrollView
            initialEmployees={data.map((d) => d.employee)}
            initialMonth={selectedMonth}
            initialYear={selectedYear}
          />
        ) : activeView === "SOLICITUDES_PENDIENTES" ? (
          <PendingRequestsView
            onApprovalSuccess={() => {
              fetchConsolidatedData();
              fetchPendingCount();
            }}
          />
        ) : (
          <>
            {/* Panel de Analítica y KPIs Directivos con Recharts */}
            <ExecutiveAnalyticsDashboard
              data={displayData}
              locations={locations}
              monthLabel={monthLabel}
              selectedPeriod={selectedPeriod}
            />

        {/* Tabla Consolidada por Empleado */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide">
                  Consolidado por Colaborador ({monthLabel})
                </h2>
                {searchQuery && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    {displayData.length} de {data.length} encontrados
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Haz clic en una fila para ver el desglose diario o pulsa &quot;Generar Desprendible&quot; para liquidar
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400">
              Cargando consolidado del personal...
            </div>
          ) : displayData.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 space-y-3">
              {searchQuery ? (
                <>
                  <p className="font-semibold text-slate-700 text-sm">
                    No se encontraron colaboradores que coincidan con &quot;{searchQuery}&quot;.
                  </p>
                  <p className="text-slate-400">Verifica el nombre o número de cédula ingresado.</p>
                  <button
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Limpiar búsqueda
                  </button>
                </>
              ) : (
                <p>No hay empleados con el filtro seleccionado en la base de datos.</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[11px] font-bold border-b border-slate-700">
                  <tr>
                    <th className="py-3.5 px-4">Colaborador</th>
                    <th className="py-3.5 px-3">Cédula</th>
                    <th className="py-3.5 px-3">Rol</th>
                    <th className="py-3.5 px-3 text-right">Salario Base</th>
                    <th className="py-3.5 px-3 text-center">Turnos</th>
                    <th className="py-3.5 px-3 text-right">Total Horas</th>
                    <th className="py-3.5 px-3 text-right">HED (Extras)</th>
                    <th className="py-3.5 px-3 text-right">Festivo (1.90x)</th>
                    <th className="py-3.5 px-4 text-right">Total Liquidado</th>
                    <th className="py-3.5 px-4 text-center">Gestión y Acciones</th>
                    <th className="py-3.5 px-3 text-center">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {displayData.map((item) => {
                    const isExpanded = expandedEmployeeId === item.employee.id;
                    return (
                      <React.Fragment key={item.employee.id}>
                        <tr
                          onClick={() => toggleExpand(item.employee.id)}
                          className={`cursor-pointer transition-colors ${
                            isExpanded ? "bg-blue-50/60" : "odd:bg-white even:bg-slate-50/60 hover:bg-amber-50/30"
                          }`}
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-sm">
                                {item.employee.name}
                              </span>
                              {item.employee.isActive === false && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-red-100 text-red-800 border border-red-200">
                                  INACTIVO
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600">
                            {item.employee.documentNumber || "N/A"}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getRoleBadge(
                                item.employee.role
                              )}`}
                            >
                              {item.employee.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap text-slate-600 font-mono">
                            ${item.employee.baseSalary.toLocaleString("es-CO")}
                          </td>
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                              {item.metrics.shiftsCount} turnos
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap font-bold text-slate-900">
                            {item.metrics.totalHoursWorked} hrs
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold">
                            {item.metrics.totalOvertimeHours > 0 ? (
                              <span className="text-amber-600 font-bold">
                                {item.metrics.totalOvertimeHours} hrs
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold">
                            {item.metrics.totalHolidayHours > 0 ? (
                              <span className="text-orange-600 font-bold">
                                {item.metrics.totalHolidayHours} hrs
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                            <span className="font-black text-slate-900 text-sm">
                              ${item.metrics.totalPayment.toLocaleString("es-CO")}
                            </span>
                            <span className="text-[10px] text-slate-400 ml-1">COP</span>
                          </td>

                          {/* Botones de Acción: Perfil 360, Desprendible y Editar */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEmployee(item.employee);
                                  setIsProfileModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                                title="Ver Perfil 360°, turnos y horas del colaborador"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Ver Detalle</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPaySlipEmployee(item);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                              >
                                <ReceiptText className="w-3.5 h-3.5" />
                                <span>Desprendible</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingEmployee(item.employee);
                                }}
                                className="p-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 hover:text-slate-900 rounded-xl transition-all cursor-pointer border border-slate-300"
                                title="Editar colaborador, salario, sede y acceso"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-blue-600" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {/* Detalle Diario Desplegable */}
                        {isExpanded && (
                          <tr className="bg-slate-50 border-y-2 border-blue-200">
                            <td colSpan={11} className="p-4 sm:p-5">
                              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                                    Detalle Diario de Turnos — {item.employee.name} (C.C. {item.employee.documentNumber})
                                  </h3>
                                  <span className="text-xs text-slate-500">
                                    {item.workLogs.length} turno(s) en {monthLabel}
                                  </span>
                                </div>

                                {item.workLogs.length === 0 ? (
                                  <p className="text-xs text-slate-400 italic py-3 text-center">
                                    No se encontraron turnos registrados para este empleado en {monthLabel}.
                                  </p>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left text-[11px] text-slate-600">
                                      <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                        <tr>
                                          <th className="py-2.5 px-3">Fecha</th>
                                          <th className="py-2.5 px-3">Turno</th>
                                          <th className="py-2.5 px-3">Horario Real</th>
                                          <th className="py-2.5 px-3 text-right">Horas</th>
                                          <th className="py-2.5 px-3 text-center">Festivo</th>
                                          <th className="py-2.5 px-3 text-right">Liquidación</th>
                                          <th className="py-2.5 px-3">Autorizado Por</th>
                                          <th className="py-2.5 px-3 text-center">Acciones</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {item.workLogs.map((log) => {
                                          const isPartido = log.shiftType === "PARTIDO";

                                          return (
                                            <tr key={log.id} className="hover:bg-slate-50">
                                              <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                                {new Date(log.date).toLocaleDateString("es-CO", {
                                                  timeZone: "UTC",
                                                  year: "numeric",
                                                  month: "short",
                                                  day: "numeric",
                                                })}
                                              </td>
                                              <td className="py-2 px-3 whitespace-nowrap">
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border">
                                                  {log.shiftType}
                                                </span>
                                              </td>
                                              <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px]">
                                                {isPartido ? (
                                                  <span>{log.startTime1}-{log.endTime1} / {log.startTime2}-{log.endTime2}</span>
                                                ) : (
                                                  <span>{log.startTime1} a {log.endTime1}</span>
                                                )}
                                              </td>
                                              <td className="py-2 px-3 text-right whitespace-nowrap font-semibold">
                                                {log.hoursWorked} hrs
                                              </td>
                                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                                {log.isHoliday ? (
                                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                    SÍ (1.90x)
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400">NO</span>
                                                )}
                                              </td>
                                              <td className="py-2 px-3 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                                                ${log.totalPayment.toLocaleString("es-CO")} COP
                                              </td>
                                              <td className="py-2 px-3 whitespace-nowrap text-slate-700">
                                                <div className="flex items-center gap-1 text-[11px]">
                                                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                                  <span>{log.authorizedBy}</span>
                                                </div>
                                              </td>
                                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-1.5">
                                                  {log.isClosed ? (
                                                    <span
                                                      className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-800 rounded-lg text-[10px] font-bold border border-amber-200 cursor-not-allowed"
                                                      title="Quincena cerrada: este turno está bloqueado contra modificaciones"
                                                    >
                                                      <Lock className="w-3 h-3 text-amber-600" />
                                                      Quincena cerrada
                                                    </span>
                                                  ) : (
                                                    <>
                                                      <button
                                                        type="button"
                                                        onClick={() => setEditingWorkLog({ log, employee: item.employee })}
                                                        title="Editar turno (Horario, Sede, Turno)"
                                                        className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg transition-colors cursor-pointer border border-amber-200"
                                                      >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleDeleteWorkLog(log.id)}
                                                        title="Eliminar turno"
                                                        className="p-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-500 rounded-lg transition-colors cursor-pointer border border-slate-200"
                                                      >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                      </button>
                                                    </>
                                                  )}
                                                </div>
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                      <tfoot className="bg-slate-100 font-bold text-slate-900">
                                        <tr>
                                          <td colSpan={3} className="py-2.5 px-3 text-right uppercase text-[10px]">
                                            Subtotal Colaborador:
                                          </td>
                                          <td className="py-2.5 px-3 text-right font-black">
                                            {item.metrics.totalHoursWorked} hrs
                                          </td>
                                          <td></td>
                                          <td className="py-2.5 px-3 text-right text-emerald-700 font-black font-mono">
                                            ${item.metrics.totalPayment.toLocaleString("es-CO")} COP
                                          </td>
                                          <td colSpan={2}></td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
                  <tr>
                    <td colSpan={5} className="py-3 px-4 text-right uppercase text-[11px]">
                      TOTAL CONSOLIDADO DEL MES:
                    </td>
                    <td className="py-3 px-3 text-right text-slate-900 font-black">
                      {Math.round(totalHorasMes * 100) / 100} hrs
                    </td>
                    <td className="py-3 px-3 text-right text-amber-700 font-black">
                      {Math.round(totalHorasExtrasMes * 100) / 100} hrs
                    </td>
                    <td className="py-3 px-3 text-right text-orange-700 font-black">
                      {Math.round(totalHorasFestivasMes * 100) / 100} hrs
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-700 text-sm font-black font-mono">
                      ${totalNominaMes.toLocaleString("es-CO")} COP
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </>
    )}
  </div>

      {/* Modal de Desprendible Action Fitness */}
      {paySlipEmployee && (
        <PaySlipModal
          isOpen={Boolean(paySlipEmployee)}
          onClose={() => setPaySlipEmployee(null)}
          employee={paySlipEmployee.employee}
          workLogs={paySlipEmployee.workLogs}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
        />
      )}

      {/* Modal Carga Masiva Excel */}
      <BulkEmployeeUploadModal
        isOpen={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => {
          fetchConsolidatedData();
          fetchPendingCount();
        }}
      />

      {/* Modal Editar Colaborador */}
      {editingEmployee && (
        <EditEmployeeModal
          isOpen={Boolean(editingEmployee)}
          onClose={() => setEditingEmployee(null)}
          onSuccess={async () => {
            setEditingEmployee(null);
            await fetchConsolidatedData();
            fetchPendingCount();
            router.refresh();
          }}
          employee={editingEmployee}
          locations={locations}
        />
      )}

      {/* Modal Editar Turno Laboral */}
      {editingWorkLog && (
        <EditWorkLogModal
          isOpen={Boolean(editingWorkLog)}
          onClose={() => setEditingWorkLog(null)}
          onSuccess={() => {
            fetchConsolidatedData();
          }}
          workLog={editingWorkLog.log}
          locations={locations}
        />
      )}

      {/* Modal Perfil 360 del Colaborador */}
      {isProfileModalOpen && selectedEmployee && (
        <EmployeeProfile360Modal
          isOpen={isProfileModalOpen}
          onClose={() => {
            setIsProfileModalOpen(false);
            setSelectedEmployee(null);
          }}
          employee={selectedEmployee}
          employeeId={selectedEmployee.id}
          locations={locations}
          onEditEmployee={(emp) => {
            setIsProfileModalOpen(false);
            setEditingEmployee(emp);
          }}
          onEditWorkLog={(log, emp) => {
            setEditingWorkLog({ log, employee: emp });
          }}
          onDataChanged={() => {
            fetchConsolidatedData();
          }}
        />
      )}
    </main>
  );
}
