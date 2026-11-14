"use client";

import React from "react";
import { Lock, Unlock, CheckCircle2 } from "lucide-react";
import { PeriodStatusItem } from "@/types/admin";

interface PayrollPeriodControlBarProps {
  currentPeriodStatus: PeriodStatusItem | null;
  activePeriodCodeType: "Q1" | "Q2";
  selectedYear: number;
  selectedMonth: number;
  isPeriodActionLoading: boolean;
  onToggleClosePeriod: (periodType?: "Q1" | "Q2") => void;
  onMarkAsPaid: (periodType?: "Q1" | "Q2") => void;
}

export default function PayrollPeriodControlBar({
  currentPeriodStatus,
  activePeriodCodeType,
  selectedYear,
  selectedMonth,
  isPeriodActionLoading,
  onToggleClosePeriod,
  onMarkAsPaid,
}: PayrollPeriodControlBarProps) {
  const isPaid = currentPeriodStatus?.status === "PAGADA";
  const isClosed = currentPeriodStatus?.status === "CERRADA";

  return (
    <div
      className={`px-4 py-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all text-xs ${
        isPaid
          ? "bg-emerald-50 border-emerald-200 text-emerald-950"
          : isClosed
          ? "bg-amber-50 border-amber-200 text-amber-950"
          : "bg-blue-50 border-blue-200 text-slate-800"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isPaid ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        ) : isClosed ? (
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
        ) : (
          <Unlock className="w-4 h-4 text-blue-600 shrink-0" />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-900">
            Estado Quincena:
          </span>
          {isPaid ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-600 text-white shadow-2xs">
              ✅ Pagada (Inmutable)
            </span>
          ) : isClosed ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-amber-600 text-white shadow-2xs">
              🔴 Cerrada (Pendiente de Pago)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-blue-600 text-white shadow-2xs">
              🟢 En Curso (Abierta)
            </span>
          )}

          <span className="text-[11px] text-slate-500 font-mono font-bold">
            ({currentPeriodStatus?.periodCode || `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${activePeriodCodeType}`})
          </span>

          {currentPeriodStatus?.closedByEmail && (
            <span className="text-[11px] text-slate-600 hidden md:inline">
              • Auditor: <span className="font-semibold">{currentPeriodStatus.closedByEmail}</span>
            </span>
          )}
          {currentPeriodStatus?.paidByEmail && (
            <span className="text-[11px] text-emerald-800 hidden md:inline">
              • Pagado por: <span className="font-semibold">{currentPeriodStatus.paidByEmail}</span>
            </span>
          )}
        </div>
      </div>

      {/* Acciones de Cierre / Reapertura / Pago */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
        {isPaid ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-800 bg-white/80 border border-emerald-300 rounded-lg">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>Inmutable</span>
          </span>
        ) : isClosed ? (
          <>
            <button
              onClick={() => onMarkAsPaid(activePeriodCodeType)}
              disabled={isPeriodActionLoading}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs w-full sm:w-auto text-center"
              title="Marcar nómina como PAGADA e inmutable para contabilidad"
            >
              {isPeriodActionLoading ? "Procesando..." : `Marcar Pagada (${activePeriodCodeType})`}
            </button>
            <button
              onClick={() => onToggleClosePeriod(activePeriodCodeType)}
              disabled={isPeriodActionLoading}
              className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold transition-all cursor-pointer w-full sm:w-auto text-center"
              title="Reabrir quincena para permitir modificaciones"
            >
              {isPeriodActionLoading ? "Procesando..." : `Reabrir (${activePeriodCodeType})`}
            </button>
          </>
        ) : (
          <button
            onClick={() => onToggleClosePeriod(activePeriodCodeType)}
            disabled={isPeriodActionLoading}
            className="px-3 py-1 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs w-full sm:w-auto text-center"
            title="Cerrar y bloquear quincena"
          >
            {isPeriodActionLoading ? "Procesando..." : `Cerrar Quincena (${activePeriodCodeType})`}
          </button>
        )}
      </div>
    </div>
  );
}
