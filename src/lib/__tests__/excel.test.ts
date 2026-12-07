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

    // 1. Encabezado Filas 1 a 3
    expect(sheet["A1"]?.v).toBe("ABC CORPORATION");
    expect(sheet["F1"]?.v).toBe("REGISTRO DE TRABAJO SUPLEMENTARIO");
    expect(sheet["A2"]?.v).toBe("SEDE: VIVA BARRANQUILLA");
    expect(sheet["A3"]?.v).toBe("MES: NOVIEMBRE");

    // 2. Encabezados Fila 5 y 6
    expect(sheet["H5"]?.v).toBe("N° de Horas");
    expect(sheet["L5"]?.v).toBe("RECARGOS");

    expect(sheet["A6"]?.v).toBe("FECHA");
    expect(sheet["B6"]?.v).toBe("NOMBRE DEL COLABORADOR");
    expect(sheet["C6"]?.v).toBe("CÉDULA");
    expect(sheet["D6"]?.v).toBe("HORA DE ENTRADA");
    expect(sheet["E6"]?.v).toBe("HORA DE SALIDA");
    expect(sheet["F6"]?.v).toBe("FIRMA DEL COLABORADOR");
    expect(sheet["G6"]?.v).toBe("Actividad Desarrollada (Cargo)");
    expect(sheet["H6"]?.v).toBe("HORA EXTRA DIURNA");
    expect(sheet["I6"]?.v).toBe("HORA EXTRA NOCTURNA");
    expect(sheet["J6"]?.v).toBe("HORA EXTRA DIURNA FESTIVA");
    expect(sheet["K6"]?.v).toBe("HORA EXTRA NOCTURNA FESTIVA");
    expect(sheet["L6"]?.v).toBe("FESTIVO");
    expect(sheet["M6"]?.v).toBe("DIURNO ORDINARIO");
    expect(sheet["N6"]?.v).toBe("NOCTURNO ORDINARIO");
    expect(sheet["O6"]?.v).toBe("NOCTURNO FESTIVO");
    expect(sheet["P6"]?.v).toBe("PERSONA QUE AUT");

    // 3. Formato de datos fila 7 (Carlos Gomez) en formato 12h h:MMAM/PM sin espacio
    expect(sheet["A7"]?.v).toBe("01/10/2026");
    expect(sheet["B7"]?.v).toBe("Carlos Gomez");
    expect(sheet["C7"]?.v).toBe("1042456789");
    expect(sheet["C7"]?.t).toBe("s");
    expect(sheet["D7"]?.v).toBe("5:20AM");
    expect(sheet["E7"]?.v).toBe("2:20PM");
    expect(sheet["F7"]?.v).toBe(""); // Firma vacía
    expect(sheet["G7"]?.v).toBe("Coach");
    expect(sheet["P7"]?.v).toBe("Milton Supervisor");

    // 4. Formato Turno Partido fila 8 (Ana Morales) en formato 12h h:MMAM/PM
    expect(sheet["A8"]?.v).toBe("02/10/2026");
    expect(sheet["B8"]?.v).toBe("Ana Morales");
    expect(sheet["D8"]?.v).toBe("5:20AM - 9:35AM / 5:10PM - 8:20PM");
    expect(sheet["E8"]?.v).toBe("");
    expect(sheet["G8"]?.v).toBe("Asesor");

    // 5. Celdas con valor numérico > 0 muestran número; celdas en 0 quedan vacías
    expect(sheet["H7"]?.v).toBe(1);    // HED = 1.00h (hora extra de 13:20 a 14:20 en el día)
    expect(sheet["I7"]?.v).toBe("");   // HEN = 0 -> celda vacía
    expect(sheet["J7"]?.v).toBe("");   // HEDF = 0 -> celda vacía
    expect(sheet["K7"]?.v).toBe("");   // HENF = 0 -> celda vacía
    expect(sheet["L7"]?.v).toBe("");   // FESTIVO = 0 -> celda vacía
    expect(sheet["O7"]?.v).toBe("");   // NOCTURNO FESTIVO = 0 -> celda vacía

    // 6. Fila final de Totales (Fila 9): suma exacta en JavaScript de las filas exportadas (sin fórmulas)
    expect(sheet["A9"]?.v).toBe("TOTALES");
    expect(sheet["H9"]?.v).toBe(1);
    expect(sheet["H9"]?.t).toBe("n");
    expect(sheet["H9"]?.f).toBeUndefined();
    expect(sheet["I9"]?.v).toBe("");
    expect(sheet["I9"]?.f).toBeUndefined();
    expect(sheet["N9"]?.v).toBe(2.67);
    expect(sheet["N9"]?.t).toBe("n");
    expect(sheet["N9"]?.f).toBeUndefined();
    expect(sheet["O9"]?.v).toBe("");
    expect(sheet["O9"]?.f).toBeUndefined();

    // 7. Pie de página (2 filas en blanco después de totales -> filas 12 y 13)
    expect(sheet["A12"]?.v).toBe("PERSONA QUE ELABORA EL REPORTE: Angelica muñoz");
    expect(String(sheet["A13"]?.v)).toContain("FECHA DE ELABORACIÓN DEL REPORTE:");

    // 8. No debe existir columna Q ni R (solo 16 columnas: A a P)
    expect(sheet["Q6"]).toBeUndefined();
    expect(sheet["Q7"]).toBeUndefined();
  });

  it("QA: 3 turnos PM (13:00 a 21:00) exportan 0 diurnas (vacío) y 6 nocturnas en total", () => {
    const pmLogs: WorkLog[] = [1, 2, 3].map((day) => ({
      id: `pm-${day}`,
      employeeId: "emp-qa",
      date: new Date(`2026-11-0${day}T12:00:00.000Z`),
      shiftType: "PM",
      startTime1: "13:00",
      endTime1: "21:00",
      authorizedBy: "Prueba QA",
      hoursWorked: 8,
      isHoliday: false,
      totalPayment: 72537,
      createdAt: new Date(),
      updatedAt: new Date(),
      employee: {
        id: "emp-qa",
        name: "Jorge Marquez",
        documentNumber: "1007951119",
        role: "COACH",
        baseSalary: 1750905,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    }));

    const buffer = generatePayrollExcelBuffer(pmLogs, "NOVIEMBRE", "VIVA BARRANQUILLA");
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    // Filas 7, 8, 9 son los 3 turnos PM: Diurno Ordinario (M) vacío, Nocturno Ordinario (N) = 2
    expect(sheet["M7"]?.v).toBe("");
    expect(sheet["N7"]?.v).toBe(2);
    expect(sheet["M8"]?.v).toBe("");
    expect(sheet["N8"]?.v).toBe(2);
    expect(sheet["M9"]?.v).toBe("");
    expect(sheet["N9"]?.v).toBe(2);

    // Fila 10 es TOTALES: Diurno (M10) vacío, Nocturno (N10) = 6 exacto
    expect(sheet["A10"]?.v).toBe("TOTALES");
    expect(sheet["M10"]?.v).toBe("");
    expect(sheet["N10"]?.v).toBe(6);
    expect(sheet["N10"]?.t).toBe("n");
  });
});
