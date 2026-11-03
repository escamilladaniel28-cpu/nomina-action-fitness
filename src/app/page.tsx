"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Employee, WorkLog } from "@/types/payroll";
import WorkLogForm from "@/components/WorkLogForm";
import WorkLogTable from "@/components/WorkLogTable";
import NewEmployeeModal from "@/components/NewEmployeeModal";
import PaySlipModal from "@/components/PaySlipModal";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import { UserPlus, Users, Clock, DollarSign, ReceiptText, ShieldAlert, KeyRound, Loader2 } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isMyPaySlipOpen, setIsMyPaySlipOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  // Redirección inmediata si el usuario no está autenticado
  useEffect(() => {
    if (status === "unauthenticated") {
      setEmployees([]);
      setLogs([]);
      router.replace("/login");
    }
  }, [status, router]);

  const fetchEmployees = async () => {
    try {
      const res = await fetch("/api/employees");
      const data = await res.json();
      if (Array.isArray(data)) {
        setEmployees(data);
      }
    } catch (err) {
      console.error("Error al cargar empleados:", err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/work-logs");
      const data = await res.json();
      if (Array.isArray(data)) {
        setLogs(data);
      }
    } catch (err) {
      console.error("Error al cargar registros:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchEmployees(), fetchLogs()]);
    setLoading(false);
  };

  useEffect(() => {
    if (status === "authenticated" && session) {
      loadData();
    } else if (status === "unauthenticated") {
      setEmployees([]);
      setLogs([]);
    }
  }, [status, session]);

  // Si la sesión está cargando o no está autenticada, mostrar pantalla de carga limpia sin revelar datos
  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl border border-slate-800 text-center space-y-3 animate-in fade-in">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700">Verificando sesión activa...</p>
        </div>
      </div>
    );
  }

  const totalNomina = logs.reduce((acc, log) => acc + log.totalPayment, 0);
  const totalHoras = logs.reduce((acc, log) => acc + log.hoursWorked, 0);

  // Perfil del empleado actual de forma segura (sin fallbacks inseguros a otros empleados)
  const myEmployeeProfile = user?.employeeId
    ? employees.find((e) => e.id === user.employeeId) || null
    : null;

  return (
    <main className="bg-slate-50 min-h-screen py-4 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        {/* Barra Superior de Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              {isAdmin ? "Supervisión de Turnos" : "Mis Turnos Laborados"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? "Sede Viva Barranquilla • Registro y consulta de turnos del equipo"
                : `${user?.name || "Colaborador"} • Registro de turnos diarios y consulta de liquidación`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
            {/* Si es empleado, puede ver su propio desprendible y cambiar contraseña */}
            {!isAdmin && (
              <>
                {myEmployeeProfile && (
                  <button
                    type="button"
                    onClick={() => setIsMyPaySlipOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 transition-all cursor-pointer w-full sm:w-auto"
                  >
                    <ReceiptText className="w-4 h-4" />
                    <span>Ver Mi Desprendible</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition-all cursor-pointer w-full sm:w-auto"
                >
                  <KeyRound className="w-4 h-4 text-slate-600" />
                  <span>Cambiar Contraseña</span>
                </button>
              </>
            )}

            {/* Si es Admin, botón primario de Nuevo Empleado */}
            {isAdmin && (
              <button
                onClick={() => setIsEmployeeModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 transition-all cursor-pointer w-full sm:w-auto"
              >
                <UserPlus className="w-4 h-4 text-slate-950" />
                <span>Nuevo Colaborador</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Tarjetas de Resumen */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider truncate">
                {isAdmin ? "Colaboradores Activos" : "Mi Cargo / Rol"}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5 tracking-tight truncate">
                {isAdmin ? employees.length : myEmployeeProfile?.role || "COLABORADOR"}
              </p>
              <p className="text-[11px] text-slate-400 mt-1 truncate">
                {isAdmin ? "Equipo en nómina" : `C.C. ${myEmployeeProfile?.documentNumber || "N/A"}`}
              </p>
            </div>
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider truncate">
                {isAdmin ? "Horas Registradas" : "Mis Horas Laboradas"}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5 tracking-tight font-mono truncate">
                {Math.round(totalHoras * 100) / 100}{" "}
                <span className="text-xs font-semibold text-slate-400 font-sans">hrs</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1 truncate">
                {isAdmin ? "Total general turnos" : `${logs.length} turnos registrados`}
              </p>
            </div>
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600" />
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider truncate">
                {isAdmin ? "Total Suplementario" : "Total Devengado Turnos"}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1.5 tracking-tight font-mono truncate">
                ${totalNomina.toLocaleString("es-CO")}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Pesos colombianos (COP)</p>
            </div>
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
            </div>
          </div>
        </div>

        {/* Layout Principal de 2 Columnas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <WorkLogForm
              employees={employees}
              onLogCreated={fetchLogs}
            />
          </div>

          <div className="lg:col-span-7">
            <WorkLogTable
              logs={logs}
              onLogDeleted={fetchLogs}
            />
          </div>
        </div>
      </div>

      {/* Modal para Crear Empleado (Solo Admin) */}
      {isAdmin && (
        <NewEmployeeModal
          isOpen={isEmployeeModalOpen}
          onClose={() => setIsEmployeeModalOpen(false)}
          onEmployeeCreated={() => {
            fetchEmployees();
          }}
        />
      )}

      {/* Modal de Desprendible para el propio empleado */}
      {myEmployeeProfile && (
        <PaySlipModal
          isOpen={isMyPaySlipOpen}
          onClose={() => setIsMyPaySlipOpen(false)}
          employee={myEmployeeProfile}
          workLogs={logs}
          selectedMonth={new Date().getMonth() + 1}
          selectedYear={new Date().getFullYear()}
        />
      )}

      {/* Modal para cambiar contraseña */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </main>
  );
}
