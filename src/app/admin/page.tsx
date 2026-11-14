"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Users,
  Calendar,
  DollarSign,
  Briefcase,
  ArrowLeft,
  FileSpreadsheet,
  FileText,
  ReceiptText,
  Search,
  X,
  UserCheck,
  Upload,
  MapPin,
  ChevronDown,
  ChevronUp,
  BarChart3,
} from "lucide-react";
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
import { EmployeeMetric } from "@/types/admin";
import { useAdminConsolidated } from "@/hooks/useAdminConsolidated";
import PayrollPeriodControlBar from "@/components/admin/PayrollPeriodControlBar";
import EmployeeConsolidatedTable from "@/components/admin/EmployeeConsolidatedTable";

export default function AdminPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login?callbackUrl=/admin");
    },
  });

  // Hook desacoplado de consolidado
  const {
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    locations,
    selectedLocationId,
    setSelectedLocationId,
    selectedPeriod,
    setSelectedPeriod,
    searchQuery,
    setSearchQuery,
    data,
    displayData,
    loading,
    setLoading,
    pendingCount,
    activePeriodCodeType,
    currentPeriodStatus,
    isPeriodActionLoading,
    monthLabel,
    locationLabel,
    periodOptions,
    totalNominaMes,
    totalHorasMes,
    totalHorasExtrasMes,
    totalHorasFestivasMes,
    totalNominaEstimada,
    totalBasicoEstimado,
    activeEmployeesCount,
    fetchConsolidatedData,
    fetchPendingCount,
    handleToggleClosePeriod,
    handleMarkAsPaidAdmin,
    handleDeleteWorkLog,
  } = useAdminConsolidated();

  // Estados visuales y de Modals
  const [activeView, setActiveView] = useState<
    "CONSOLIDADO_MENSUAL" | "NOMINA_QUINCENAL" | "SOLICITUDES_PENDIENTES"
  >("CONSOLIDADO_MENSUAL");
  const [showAnalytics, setShowAnalytics] = useState<boolean>(false);

  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [paySlipEmployee, setPaySlipEmployee] = useState<EmployeeMetric | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeMetric["employee"] | null>(null);
  const [editingWorkLog, setEditingWorkLog] = useState<{ log: any; employee: any } | null>(null);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState<boolean>(false);

  // Protección de Rol ADMIN: si es EMPLEADO, redirige al login con error
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.push("/login?callbackUrl=/admin&error=AccessDenied");
    }
  }, [status, session, router]);

  // Protección total de sesión
  if (status === "loading" || !session || session?.user?.role !== "ADMIN") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">
            {status === "loading" ? "Cargando sesión..." : "Verificando permisos de Gerente..."}
          </p>
        </div>
      </div>
    );
  }

  const flattenedWorkLogs = (Array.isArray(data) ? data : []).flatMap((item) =>
    (Array.isArray(item?.workLogs) ? item.workLogs : []).map((log) => ({
      ...log,
      employee: item.employee,
    }))
  );

  const handleDownloadPDF = () => {
    if (flattenedWorkLogs.length === 0) {
      toast.error("No hay turnos registrados en este mes para generar el PDF.");
      return;
    }
    toast.success("Descargando desprendible...");
    generatePayrollPDF(flattenedWorkLogs as any, monthLabel, locationLabel);
  };

  return (
    <main className="bg-slate-50 min-h-screen py-4 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Barra Superior de Control y Exportación */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-3 sm:p-5 rounded-xl border border-slate-200 shadow-xs w-full min-w-0 overflow-hidden">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-colors cursor-pointer"
              title="Volver al Registro de Turnos"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Nómina y Turnos
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {locationLabel} • {monthLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {/* Barra de Búsqueda por Nombre o Cédula */}
            <div className="relative flex items-center bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all w-full sm:w-60 md:w-64">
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

            {/* Selector Compacto Unificado de Período (Mes + Año + Quincena) */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300 w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-amber-500 ml-1.5 shrink-0" />
              <select
                value={`${selectedYear}-${selectedMonth}-${selectedPeriod}`}
                onChange={(e) => {
                  const parts = e.target.value.split("-");
                  if (parts.length === 3) {
                    setSelectedYear(Number(parts[0]));
                    setSelectedMonth(Number(parts[1]));
                    setSelectedPeriod(parts[2] as "ALL" | "Q1" | "Q2");
                  }
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full sm:w-auto"
              >
                {periodOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro Multi-Sede Barranquilla */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300 w-full sm:w-auto">
              <MapPin className="w-4 h-4 text-slate-400 ml-1.5 shrink-0" />
              <select
                value={selectedLocationId}
                onChange={(e) => {
                  setSelectedLocationId(e.target.value);
                  setLoading(true);
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full sm:max-w-[160px] truncate"
              >
                <option value="ALL">Todas las Sedes</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Botones de Acción */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <a
                href={`/api/export?month=${selectedMonth}&year=${selectedYear}&locationId=${selectedLocationId}&period=${selectedPeriod}`}
                download
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer col-span-2 sm:col-span-1"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Descargar Excel</span>
              </a>

              <button
                onClick={handleDownloadPDF}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition-all cursor-pointer"
                title="Descargar PDF consolidado"
              >
                <FileText className="w-4 h-4 text-slate-500" />
                <span>PDF</span>
              </button>

              <button
                onClick={() => setIsBulkUploadOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
                title="Importar turnos masivamente desde Excel"
              >
                <Upload className="w-4 h-4 text-slate-950" />
                <span>Carga Masiva</span>
              </button>
            </div>
          </div>
        </div>

        {/* Franja Desacoplada de Estado de Cierre ERP */}
        <PayrollPeriodControlBar
          currentPeriodStatus={currentPeriodStatus}
          activePeriodCodeType={activePeriodCodeType}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          isPeriodActionLoading={isPeriodActionLoading}
          onToggleClosePeriod={handleToggleClosePeriod}
          onMarkAsPaid={handleMarkAsPaidAdmin}
        />

        {/* 3 Tarjetas Ejecutivas Minimalistas (KPIs Consolidados) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Tarjeta 1: NÓMINA TOTAL */}
          <div className="bg-white p-3 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Nómina Total
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tracking-tight">
                ${totalNominaEstimada.toLocaleString("es-CO")}
                <span className="text-xs text-slate-400 font-sans font-semibold ml-1.5">COP</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Básico: ${totalBasicoEstimado.toLocaleString("es-CO")} • Suplementario: ${totalNominaMes.toLocaleString("es-CO")}
              </p>
            </div>
          </div>

          {/* Tarjeta 2: COLABORADORES ACTIVOS */}
          <div className="bg-white p-3 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Colaboradores Activos
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tracking-tight">
                {activeEmployeesCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {displayData.length} colaboradores en nómina este período
              </p>
            </div>
          </div>

          {/* Tarjeta 3: SOLICITUDES PENDIENTES */}
          <div className="bg-white p-3 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Solicitudes Pendientes
              </span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${pendingCount > 0 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                <UserCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tracking-tight">
                {pendingCount}
              </p>
              {pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveView("SOLICITUDES_PENDIENTES")}
                  className="mt-1 text-xs font-bold text-amber-600 hover:text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Revisar solicitudes ({pendingCount}) →
                </button>
              ) : (
                <p className="text-xs text-emerald-600 font-semibold mt-1">
                  ✓ Al día • Sin pendientes
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Barra de Navegación y Botón de Analíticas */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-3 sm:px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs w-full min-w-0 overflow-hidden">
          <div className="w-full sm:w-auto overflow-x-auto whitespace-nowrap pb-1 sm:pb-0 px-2 sm:px-0 min-w-0">
            <div className="flex items-center gap-2 min-w-max">
              <button
                onClick={() => setActiveView("CONSOLIDADO_MENSUAL")}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeView === "CONSOLIDADO_MENSUAL"
                    ? "bg-slate-900 text-amber-400 font-extrabold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 inline mr-1.5" />
                <span>Trabajo Suplementario y Turnos</span>
              </button>

              <button
                onClick={() => setActiveView("NOMINA_QUINCENAL")}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeView === "NOMINA_QUINCENAL"
                    ? "bg-slate-900 text-amber-400 font-extrabold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <ReceiptText className="w-3.5 h-3.5 inline mr-1.5" />
                <span>Nómina Quincenal</span>
              </button>

              <button
                onClick={() => setActiveView("SOLICITUDES_PENDIENTES")}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeView === "SOLICITUDES_PENDIENTES"
                    ? "bg-slate-900 text-amber-400 font-extrabold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Solicitudes</span>
                {pendingCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black bg-amber-500 text-slate-950">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Botón Colapsable de Gráficas Recharts */}
          {activeView === "CONSOLIDADO_MENSUAL" && (
            <button
              type="button"
              onClick={() => setShowAnalytics(!showAnalytics)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold border border-slate-300 transition-all cursor-pointer w-full sm:w-auto"
            >
              <BarChart3 className="w-4 h-4 text-amber-500" />
              <span>{showAnalytics ? "Ocultar Analíticas" : "Ver Analíticas Detalladas"}</span>
              {showAnalytics ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {activeView === "NOMINA_QUINCENAL" ? (
          <QuincenalPayrollView
            initialEmployees={(Array.isArray(data) ? data : []).map((d) => d?.employee).filter(Boolean)}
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
            {/* Panel de Analítica Colapsable con Recharts */}
            {showAnalytics && (
              <div className="animate-in fade-in duration-300">
                <ExecutiveAnalyticsDashboard
                  data={displayData || []}
                  locations={locations || []}
                  monthLabel={monthLabel}
                  selectedPeriod={selectedPeriod}
                  showOnlyCharts={true}
                />
              </div>
            )}

            {/* Tabla y Cards Desacopladas por Colaborador */}
            <EmployeeConsolidatedTable
              displayData={displayData}
              totalEmployeesCount={data.length}
              loading={loading}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery("")}
              monthLabel={monthLabel}
              totalHorasMes={totalHorasMes}
              totalHorasExtrasMes={totalHorasExtrasMes}
              totalHorasFestivasMes={totalHorasFestivasMes}
              totalNominaMes={totalNominaMes}
              onSelectEmployeeProfile={(employee) => {
                setSelectedEmployee(employee);
                setIsProfileModalOpen(true);
              }}
              onGeneratePaySlip={(item) => setPaySlipEmployee(item)}
              onEditEmployee={(employee) => setEditingEmployee(employee)}
              onEditWorkLog={(log, employee) => setEditingWorkLog({ log, employee })}
              onDeleteWorkLog={handleDeleteWorkLog}
            />
          </>
        )}
      </div>

      {/* Modals de Gestión */}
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

      <BulkEmployeeUploadModal
        isOpen={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => {
          fetchConsolidatedData();
          fetchPendingCount();
        }}
      />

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
