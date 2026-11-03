"use client";

import React, { useState, useRef } from "react";
import {
  FileSpreadsheet,
  Upload,
  Download,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Users,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface BulkEmployeeUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BulkEmployeeUploadModal({
  isOpen,
  onClose,
  onSuccess,
}: BulkEmployeeUploadModalProps) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    count: number;
    message: string;
    errors?: string[];
    employees?: Array<{
      name: string;
      documentNumber: string;
      role: string;
      email: string;
      salary: number;
    }>;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setResult(null);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Por favor selecciona un archivo Excel (.xlsx o .xls)");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/bulk-import-employees", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Ocurrió un error al procesar el archivo Excel, intenta de nuevo");
      }

      toast.success("¡Carga masiva completada exitosamente!");
      setResult({
        count: data.count,
        message: data.message,
        errors: data.errors,
        employees: data.employees,
      });

      onSuccess();
    } catch (err: any) {
      const msg = err?.message && !err.message.includes("Prisma") && !err.message.includes("500")
        ? err.message
        : "Ocurrió un error al procesar el archivo, intenta de nuevo";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setError(null);
    setResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95">
        {/* Cabecera del Modal */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white tracking-wide truncate">
                Carga Masiva de Empleados
              </h3>
              <p className="text-[10px] text-slate-400 truncate">
                Importación en Lote desde Archivo Excel
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {/* Resultado de Éxito */}
          {result ? (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-black text-emerald-900">
                  {result.message}
                </h4>
                <p className="text-xs text-emerald-700">
                  Los registros de Empleado y Usuario fueron creados con estado <strong>ACTIVE</strong>.
                </p>
                <p className="text-[11px] text-slate-500 font-mono bg-white p-2 rounded-lg border border-emerald-200 mt-2">
                  🔑 Clave por defecto para cada empleado: Su mismo número de cédula.
                </p>
              </div>

              {result.employees && result.employees.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {result.employees.map((emp, i) => (
                    <div key={i} className="p-2.5 flex items-center justify-between bg-slate-50/50">
                      <div>
                        <p className="font-bold text-slate-900">{emp.name}</p>
                        <p className="text-[10px] text-slate-500">
                          C.C. {emp.documentNumber} • {emp.email}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-slate-200 text-slate-800">
                          {emp.role}
                        </span>
                        <p className="text-[10px] font-mono font-bold text-emerald-700 mt-0.5">
                          ${emp.salary.toLocaleString("es-CO")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {result.errors && result.errors.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Advertencias durante la importación:
                  </p>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5">
                    {result.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Cerrar y Ver Empleados en el Panel
              </button>
            </div>
          ) : (
            <form onSubmit={handleUpload} className="space-y-4">
              {/* Instrucción y Botón de Plantilla */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <p className="font-bold text-slate-800">Columnas requeridas en el Excel:</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                    Nombre | Cédula | Correo | Rol | Salario Base
                  </p>
                </div>
                <a
                  href="/api/admin/download-employee-template"
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-blue-700 shadow-xs shrink-0 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Plantilla</span>
                </a>
              </div>

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              {/* Zona de Arrastrar o Seleccionar Archivo */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                  file
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-slate-300 hover:border-amber-500 bg-slate-50/50 hover:bg-amber-50/20"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-2">
                  <Upload className="w-6 h-6" />
                </div>

                {file ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-emerald-800 flex items-center justify-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      {file.name}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {(file.size / 1024).toFixed(1)} KB • Haz clic para cambiar de archivo
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-700">
                      Haz clic para seleccionar el archivo Excel
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Formatos compatibles: .xlsx, .xls
                    </p>
                  </div>
                )}
              </div>

              {/* Botones de Acción */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={loading || !file}
                  className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 text-xs font-black rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Procesando Excel...</span>
                    </>
                  ) : (
                    <span>Cargar Empleados</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
