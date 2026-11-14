import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx-js-style";
import { generatePayrollExcelBuffer } from "../excel";
import { WorkLog } from "@/types/payroll";

describe("generatePayrollExcelBuffer", () => {
  it("genera el archivo de Excel con la estructura exacta de la planilla física", () => {
    const mockLogs: WorkLog[] = [
      {
        id: "log-1",
        employeeId: "emp-1",
        date: new Date("2026-10-01T00:00:00.000Z"),
        shiftType: "AM",
        startTime1: "05:20",
        endTime1: "14:20",
        authorizedBy: "Milton Supervisor",
        hoursWorked: 9,
        isHoliday: false,
        totalPayment: 100000,
        createdAt: new Date(),
        updatedAt: new Date(),
        employee: {
          id: "emp-1",
          name: "Carlos Gomez",
          documentNumber: "1042456789",
          role: "COACH",
          baseSalary: 1750000,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      {
        id: "log-2",
        employeeId: "emp-2",
        date: new Date("2026-10-02T00:00:00.000Z"),
        shiftType: "PARTIDO",
        startTime1: "05:20",
        endTime1: "09:35",
        startTime2: "17:10",
        endTime2: "20:20",
        authorizedBy: "Gerencia",
        hoursWorked: 7.42,
        isHoliday: false,
        totalPayment: 85000,
        createdAt: new Date(),
        updatedAt: new Date(),
        employee: {
          id: "emp-2",
          name: "Ana Morales",
          documentNumber: "1043999888",
          role: "ASESOR",
          baseSalary: 1423500,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ];

    const buffer = generatePayrollExcelBuffer(mockLogs);
    expect(buffer).toBeDefined();
    expect(buffer.length).toBeGreaterThan(0);

    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    expect(sheetName).toBe("TRABAJO SUPLEMENTARIO");

    const sheet = workbook.Sheets[sheetName];

    // 1. Título Superior en Fila 1
    expect(sheet["A1"]?.v).toBe("REGISTRO DE TRABAJO SUPLEMENTARIO");

    // 2. Encabezados Fila 3 y 4
    expect(sheet["A3"]?.v).toBe("Fecha");
    expect(sheet["B3"]?.v).toBe("NOMBRE DEL COLABORADOR");
    expect(sheet["C3"]?.v).toBe("CÉDULA");
    expect(sheet["D3"]?.v).toBe("HORA DE ENTRADA");
    expect(sheet["E3"]?.v).toBe("HORA DE SALIDA");
    expect(sheet["F3"]?.v).toBe("FIRMA DEL COLABORADOR");
    expect(sheet["G3"]?.v).toBe("Actividad Desarrollada (Cargo)");
    expect(sheet["H3"]?.v).toBe("EXTRAS");
    expect(sheet["L3"]?.v).toBe("FESTIVO");
    expect(sheet["M3"]?.v).toBe("RECARGOS");
    expect(sheet["P3"]?.v).toBe("PERSONA QUE AUTORIZA");

    // Sub-encabezados Fila 4
    expect(sheet["H4"]?.v).toBe("HORA EXTRA DIURNA");
    expect(sheet["I4"]?.v).toBe("HORA EXTRA NOCTURNA");
    expect(sheet["J4"]?.v).toBe("HORA EXTRA DIURNA FESTIVA");
    expect(sheet["K4"]?.v).toBe("HORA EXTRA NOCTURNA FESTIVA");
    expect(sheet["M4"]?.v).toBe("DIURNO ORDINARIO");
    expect(sheet["N4"]?.v).toBe("NOCTURNO ORDINARIO");
    expect(sheet["O4"]?.v).toBe("NOCTURNO FESTIVO");

    // 3. Formato de datos fila 5 (Carlos Gomez) en formato 12h AM/PM
    expect(sheet["A5"]?.v).toBe("01/10/2026");
    expect(sheet["B5"]?.v).toBe("Carlos Gomez");
    expect(sheet["C5"]?.v).toBe("1042456789");
    expect(sheet["D5"]?.v).toBe("5:20 AM");
    expect(sheet["E5"]?.v).toBe("2:20 PM");
    expect(sheet["F5"]?.v).toBe(""); // Firma vacía
    expect(sheet["G5"]?.v).toBe("Coach");
    expect(sheet["P5"]?.v).toBe("Milton Supervisor");

    // 4. Formato Turno Partido fila 6 (Ana Morales) en formato 12h AM/PM
    expect(sheet["A6"]?.v).toBe("02/10/2026");
    expect(sheet["B6"]?.v).toBe("Ana Morales");
    expect(sheet["D6"]?.v).toBe("5:20 AM - 9:35 AM / 5:10 PM - 8:20 PM");
    expect(sheet["E6"]?.v).toBe("");
    expect(sheet["G6"]?.v).toBe("Asesor");

    // 5. Celdas con valor numérico > 0 muestran número; celdas en 0 quedan vacías
    expect(sheet["H5"]?.v).toBe(1);    // HED = 1.00h (hora extra de 13:20 a 14:20 en el día)
    expect(sheet["I5"]?.v).toBe("");   // HEN = 0 -> celda vacía
    expect(sheet["J5"]?.v).toBe("");   // HEDF = 0 -> celda vacía
    expect(sheet["K5"]?.v).toBe("");   // HENF = 0 -> celda vacía
    expect(sheet["L5"]?.v).toBe("");   // FESTIVO = 0 -> celda vacía
    expect(sheet["O5"]?.v).toBe("");   // NOCTURNO FESTIVO = 0 -> celda vacía

    // 6. Fila final de Totales: suma exacta en JavaScript de las filas exportadas (sin fórmulas)
    expect(sheet["A7"]?.v).toBe("TOTALES");
    // Columna H (HED): Fila 5 tiene 1, Fila 6 tiene "" -> Total exacto 1 numérico
    expect(sheet["H7"]?.v).toBe(1);
    expect(sheet["H7"]?.t).toBe("n");
    expect(sheet["H7"]?.f).toBeUndefined();
    // Columna I (HEN): No hay extras nocturnas -> Total queda vacío
    expect(sheet["I7"]?.v).toBe("");
    expect(sheet["I7"]?.f).toBeUndefined();
    // Columna N (NOCTURNO ORDINARIO): Fila 5 tiene 0.67, Fila 6 tiene 2.00 -> Total exacto 2.67 numérico
    expect(sheet["N7"]?.v).toBe(2.67);
    expect(sheet["N7"]?.t).toBe("n");
    expect(sheet["N7"]?.f).toBeUndefined();
    // Columna O (NOCTURNO FESTIVO): No tiene datos arriba -> Total queda vacío y sin fórmula
    expect(sheet["O7"]?.v).toBe("");
    expect(sheet["O7"]?.f).toBeUndefined();

    // 7. No debe existir columna Q ni R (solo 16 columnas: A a P)
    expect(sheet["Q3"]).toBeUndefined();
    expect(sheet["Q5"]).toBeUndefined();
  });
});
