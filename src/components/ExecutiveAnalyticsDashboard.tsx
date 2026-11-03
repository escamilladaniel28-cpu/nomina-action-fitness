"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Clock,
  Users,
  Building2,
  Sparkles,
  Flame,
  Calendar,
  Layers,
  BarChart3,
  Activity,
  ArrowUpRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { splitDayAndNightMinutes } from "@/lib/calculations";

interface EmployeeMetric {
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    role: string;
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
    shiftType: string;
    startTime1: string;
    endTime1: string;
    startTime2?: string | null;
    endTime2?: string | null;
    hoursWorked: number;
    isHoliday: boolean;
    totalPayment: number;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  }>;
}

interface ExecutiveDashboardProps {
  data: EmployeeMetric[];
  locations: Array<{ id: string; name: string; costCenterCode: string }>;
  monthLabel: string;
  selectedPeriod: "ALL" | "Q1" | "Q2";
  showOnlyCharts?: boolean;
}

export default function ExecutiveAnalyticsDashboard({
  data,
  locations,
  monthLabel,
  selectedPeriod,
  showOnlyCharts = false,
}: ExecutiveDashboardProps) {
  // Evitar desajustes de hidratación en SSR de Next.js montando Recharts en cliente
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 1. CÁLCULO DE KPIS DIRECTIVOS
  const kpis = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const safeLocations = Array.isArray(locations) ? locations : [];
    const totalSuplementario = list.reduce((acc, item) => acc + (item?.metrics?.totalPayment || 0), 0);
    const totalHoras = list.reduce((acc, item) => acc + (item?.metrics?.totalHoursWorked || 0), 0);
    const totalHorasExtras = list.reduce((acc, item) => acc + (item?.metrics?.totalOvertimeHours || 0), 0);
    const totalHorasFestivas = list.reduce((acc, item) => acc + (item?.metrics?.totalHolidayHours || 0), 0);
    const activeEmployeesCount = list.filter((i) => i?.employee?.isActive !== false).length;

    // Calcular básico total proporcional según período
    const divisorPeriodo = selectedPeriod === "ALL" ? 1 : 2;
    const totalBasicoEstimado = list.reduce(
      (acc, item) => acc + Math.round((item?.employee?.baseSalary || 0) / divisorPeriodo),
      0
    );
    const totalNominaEstimada = totalBasicoEstimado + totalSuplementario;

    // Agrupar gasto por sede para encontrar la sede de mayor impacto
    const locationCostMap: Record<string, { name: string; code: string; cost: number; shifts: number }> = {};

    // Inicializar sedes registradas
    safeLocations.forEach((loc) => {
      if (loc && loc.id) {
        locationCostMap[loc.id] = { name: loc.name || "Sede", code: loc.costCenterCode || "---", cost: 0, shifts: 0 };
      }
    });

    list.forEach((item) => {
      (item?.workLogs || []).forEach((log) => {
        const locId = log?.locationId || log?.location?.id || item?.employee?.locationId || "DESCONOCIDA";
        const locName = log?.location?.name || item?.employee?.location?.name || "Otras Sedes";
        const locCode = log?.location?.costCenterCode || item?.employee?.location?.costCenterCode || "---";

        if (!locationCostMap[locId]) {
          locationCostMap[locId] = { name: locName, code: locCode, cost: 0, shifts: 0 };
        }
        locationCostMap[locId].cost += log?.totalPayment || 0;
        locationCostMap[locId].shifts += 1;
      });
    });

    let topLocation = { name: "Sedes Balanceadas", code: "---", cost: 0, percent: 0 };
    const locEntries = Object.values(locationCostMap);
    if (locEntries.length > 0) {
      const sorted = [...locEntries].sort((a, b) => b.cost - a.cost);
      if (sorted[0] && sorted[0].cost > 0) {
        const percent = totalSuplementario > 0 ? Math.round((sorted[0].cost / totalSuplementario) * 100) : 0;
        topLocation = { ...sorted[0], percent };
      }
    }

    return {
      totalNominaEstimada,
      totalBasicoEstimado,
      totalSuplementario,
      totalHoras: Math.round(totalHoras * 100) / 100,
      totalHorasExtrasYFestivas: Math.round((totalHorasExtras + totalHorasFestivas) * 100) / 100,
      activeEmployeesCount,
      totalEmployees: list.length,
      topLocation,
    };
  }, [data, locations, selectedPeriod]);

  // 2. DATOS PARA GRÁFICO 1: GASTO POR SEDE
  const chartDataByLocation = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const safeLocations = Array.isArray(locations) ? locations : [];
    const locationMap: Record<string, { sede: string; suplementario: number; horas: number; turnos: number }> = {};

    // Poblar con las sedes oficiales
    safeLocations.forEach((loc) => {
      if (loc && loc.name) {
        locationMap[loc.name] = { sede: loc.name, suplementario: 0, horas: 0, turnos: 0 };
      }
    });

    list.forEach((item) => {
      (item?.workLogs || []).forEach((log) => {
        const locName = log?.location?.name || item?.employee?.location?.name || "Plaza Campestre";
        if (!locationMap[locName]) {
          locationMap[locName] = { sede: locName, suplementario: 0, horas: 0, turnos: 0 };
        }
        locationMap[locName].suplementario += log?.totalPayment || 0;
        locationMap[locName].horas += log?.hoursWorked || 0;
        locationMap[locName].turnos += 1;
      });
    });

    const entries = Object.values(locationMap).map((item) => ({
      ...item,
      horas: Math.round(item.horas * 10) / 10,
    }));

    if (entries.length === 0) {
      return [{ sede: "Sede Viva", suplementario: 0, horas: 0, turnos: 0 }];
    }

    return entries;
  }, [data, locations]);

  // 3. DATOS PARA GRÁFICO 2: EVOLUCIÓN DIARIA Y PICOS DE HORAS EXTRAS / RECARGOS
  const chartDataDailyTrends = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const dayMap: Record<string, { dia: string; dayNum: number; horasExtras: number; horasNocturnas: number; costo: number }> = {};

    list.forEach((item) => {
      (item.workLogs || []).forEach((log) => {
        if (!log.date) return;
        const d = new Date(log.date);
        const dayNum = d.getUTCDate();
        const key = `Día ${String(dayNum).padStart(2, "0")}`;

        if (!dayMap[key]) {
          dayMap[key] = { dia: key, dayNum, horasExtras: 0, horasNocturnas: 0, costo: 0 };
        }

        // Horas extras
        const otHours = Math.max(0, log.hoursWorked - 8);
        dayMap[key].horasExtras += otHours;

        // Horas nocturnas
        if (log.startTime1 && log.endTime1 && log.shiftType !== "DESCANSO") {
          const b1 = splitDayAndNightMinutes(log.startTime1, log.endTime1);
          const b2 = log.startTime2 && log.endTime2 ? splitDayAndNightMinutes(log.startTime2, log.endTime2) : { nightMinutes: 0 };
          const nightMin = b1.nightMinutes + (b2.nightMinutes || 0);
          dayMap[key].horasNocturnas += nightMin / 60;
        }

        dayMap[key].costo += log.totalPayment || 0;
      });
    });

    // Ordenar cronológicamente por día
    const sortedDays = Object.values(dayMap).sort((a, b) => a.dayNum - b.dayNum);

    // Si hay muy pocos registros (ej. inicio de quincena), asegurar al menos estructura de muestra
    if (sortedDays.length === 0) {
      return [
        { dia: "Día 01", horasExtras: 0, horasNocturnas: 0, costo: 0 },
        { dia: "Día 05", horasExtras: 0, horasNocturnas: 0, costo: 0 },
        { dia: "Día 10", horasExtras: 0, horasNocturnas: 0, costo: 0 },
        { dia: "Día 15", horasExtras: 0, horasNocturnas: 0, costo: 0 },
      ];
    }

    return sortedDays.map((d) => ({
      ...d,
      horasExtras: Math.round(d.horasExtras * 10) / 10,
      horasNocturnas: Math.round(d.horasNocturnas * 10) / 10,
    }));
  }, [data]);

  if (!mounted) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-slate-400 text-xs animate-pulse">
        Cargando visualizaciones ejecutivas...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 4 TARJETAS EJECUTIVAS EN MODO DARK PREMIUM */}
      {!showOnlyCharts && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Costo Total de Nómina */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                Nómina Estimada
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <TrendingUp className="w-3 h-3" />
                +3.4%
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
              ${kpis.totalNominaEstimada.toLocaleString("es-CO")}
            </p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Básico: ${kpis.totalBasicoEstimado.toLocaleString("es-CO")}</span>
              <span className="text-amber-400">Extra: ${kpis.totalSuplementario.toLocaleString("es-CO")}</span>
            </div>
          </div>

          {/* KPI 2: Total Horas Extras y Recargos */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Horas Extras & Recargos
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Activity className="w-3 h-3" />
                Supervisado
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-black text-amber-400 font-mono tracking-tight">
                {kpis.totalHorasExtrasYFestivas}
              </p>
              <span className="text-xs font-bold text-slate-400">hrs acumuladas</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Total horas del mes: {kpis.totalHoras}h</span>
              <span className="text-emerald-400 font-bold">CST 2026</span>
            </div>
          </div>

          {/* KPI 3: Total Empleados Activos */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                Colaboradores Activos
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                100% Planta
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                {kpis.activeEmployeesCount}
              </p>
              <span className="text-xs font-semibold text-slate-400">
                de {kpis.totalEmployees} registrados
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Entrenadores & Coaches</span>
              <span className="text-blue-400 font-bold">Action Fitness</span>
            </div>
          </div>

          {/* KPI 4: Sede con Mayor Gasto */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl group-hover:bg-purple-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-purple-400" />
                Sede Mayor Impacto
              </span>
              {kpis.topLocation.percent > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  {kpis.topLocation.percent}% volumen
                </span>
              )}
            </div>
            <p className="text-xl sm:text-2xl font-black text-white truncate tracking-tight">
              {kpis.topLocation.name}
            </p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>C.C. {kpis.topLocation.code}</span>
              <span className="text-purple-400 font-mono font-bold">
                ${kpis.topLocation.cost.toLocaleString("es-CO")}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2 GRÁFICOS EJECUTIVOS EN PARALELO (GRID 2 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0">
        {/* GRÁFICO 1: GASTO NÓMINA VS. SEDE (BARRAS) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Gasto Suplementario por Sede
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribución de recargos y turnos en Barranquilla ({monthLabel})
              </p>
            </div>
            <span className="px-2 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded-lg font-mono">
              Recharts • Bares
            </span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartDataByLocation} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} vertical={false} />
                <XAxis
                  dataKey="sede"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "#475569" }}
                  interval={0}
                  tick={{ fill: "#94a3b8", fontWeight: 600 }}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  cursor={{ fill: "#1e293b", opacity: 0.6 }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-slate-700/80 p-3 rounded-xl shadow-2xl backdrop-blur-md">
                          <p className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                            {d.sede}
                          </p>
                          <div className="space-y-1 text-[11px] font-medium text-slate-300 font-mono">
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Total Liquidado:</span>
                              <span className="font-bold text-cyan-400">
                                ${d.suplementario.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Horas Trabajadas:</span>
                              <span className="text-slate-200">{d.horas} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Turnos Registrados:</span>
                              <span className="text-slate-200">{d.turnos}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="suplementario"
                  fill="#06b6d4"
                  radius={[8, 8, 0, 0]}
                  name="Costo Suplementario"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GRÁFICO 2: CURVA DE HORAS EXTRAS Y RECARGOS (ÁREA MONOTONA) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Evolución Diaria de Horas Extras & Recargos
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Detección de sobrecostos y picos de operación nocturna
              </p>
            </div>
            <span className="px-2 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-bold rounded-lg font-mono">
              Recharts • Área
            </span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartDataDailyTrends} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <defs>
                  <linearGradient id="gradientNocturnas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradientExtras" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} vertical={false} />
                <XAxis
                  dataKey="dia"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "#475569" }}
                  tick={{ fill: "#94a3b8", fontWeight: 600 }}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-slate-700/80 p-3 rounded-xl shadow-2xl backdrop-blur-md">
                          <p className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-purple-400" />
                            {d.dia} ({monthLabel})
                          </p>
                          <div className="space-y-1 text-[11px] font-medium font-mono">
                            <div className="flex justify-between gap-4 text-purple-300">
                              <span>Recargo Nocturno:</span>
                              <span className="font-bold">{d.horasNocturnas} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-300">
                              <span>Horas Extras Diurnas:</span>
                              <span className="font-bold">{d.horasExtras} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4 text-emerald-400 border-t border-slate-800 pt-1">
                              <span>Costo Estimado Día:</span>
                              <span className="font-bold">${d.costo.toLocaleString("es-CO")} COP</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="horasNocturnas"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientNocturnas)"
                  name="Horas Nocturnas (35%)"
                />
                <Area
                  type="monotone"
                  dataKey="horasExtras"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientExtras)"
                  name="Horas Extras (1.25x)"
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: 10, fontSize: 11, fontWeight: 600, color: "#94a3b8" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
