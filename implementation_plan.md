# Plan de Implementación: Sistema de Nómina y Horas Extras (Colombia 2026)

Este documento describe la arquitectura, fundamentos legales, modelo de datos y plan de desarrollo paso a paso para la aplicación web de registro y liquidación de horas extras y recargos bajo la normativa laboral colombiana vigente para el año **2026**.

---

## 1. Contexto Normativo y Parámetros Laborales Colombia (2026)

### 1.1 Reducción de la Jornada Laboral (Ley 2101 de 2021)
En Colombia rige la reducción gradual de la jornada ordinaria máxima semanal sin disminución salarial:
- **Hasta el 14 de julio de 2026:** Jornada máxima de **44 horas semanales** (divisor mensual estimado: $\approx 220$ o 190.67 según cálculo proporcional).
- **A partir del 15 de julio de 2026:** Jornada máxima de **42 horas semanales** (divisor mensual proporcional: $\frac{42 \times 30}{6} = 210$ horas o según convención interna de empresa).
> [!IMPORTANT]
> El sistema implementará el divisor y la jornada máxima como **parámetros configurables** (por defecto 42/44 hrs) para liquidar con exactitud el valor de la hora ordinaria:
> $$\text{Valor Hora Ordinaria} = \frac{\text{Salario Base}}{\text{Divisor Horas Mensuales}}$$

### 1.2 Franjas Horarias (Código Sustantivo del Trabajo - Art. 160)
- **Jornada Diurna:** 06:00 a 21:00 (9:00 p.m.)
- **Jornada Nocturna:** 21:00 a 06:00 (6:00 a.m. del día siguiente)

### 1.3 Factores y Porcentajes de Recargo Legal
| Concepto | Código | Recargo | Factor Total sobre Hora Ordinaria |
| :--- | :--- | :--- | :--- |
| **Hora Ordinaria Diurna** | `HOD` | 0% | $1.00$ |
| **Recargo Nocturno Ordinario** | `RN` | +35% | $0.35$ (recargo adicional a la ordinaria) |
| **Hora Extra Diurna** | `HED` | +25% | $1.25$ |
| **Hora Extra Nocturna** | `HEN` | +75% | $1.75$ |
| **Recargo Dominical/Festivo Diurno** | `RDF` | +75% | $0.75$ o $1.75$ según se pague completa |
| **Recargo Dominical/Festivo Nocturno** | `RDFN` | +110% (75% + 35%) | $1.10$ o $2.10$ |
| **Hora Extra Dominical/Festiva Diurna**| `HEDF` | +100% (75% + 25%)| $2.00$ |
| **Hora Extra Dominical/Festiva Nocturna**| `HENF`| +150% (75% + 75%)| $2.50$ |

---

## 2. Arquitectura del Proyecto (Next.js 15 + Prisma + SQLite)

```
c:\Users\Milton\Music\PLANILLA-MVP/
├── prisma/
│   ├── schema.prisma           # Modelos Employee y WorkLog
│   └── dev.db                  # Base de datos local SQLite
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── employees/
│   │   │   │   └── route.ts    # GET y POST empleados
│   │   │   ├── work-logs/
│   │   │   │   ├── route.ts    # GET y POST registros de trabajo
│   │   │   │   └── [id]/route.ts # DELETE/PUT registro
│   │   │   └── export/
│   │   │       └── route.ts    # Generación y descarga de archivo Excel (.xlsx)
│   │   ├── globals.css         # Estilos globales y Tailwind CSS
│   │   ├── layout.tsx          # Layout principal con navegación
│   │   └── page.tsx            # Dashboard: registro y planilla consolidada
│   ├── components/
│   │   ├── EmployeeModal.tsx   # Modal de creación y gestión de empleados
│   │   ├── WorkLogForm.tsx     # Formulario de ingreso de turnos con preview dinámico
│   │   ├── WorkLogTable.tsx    # Tabla interactiva tipo Excel con filtros y totales
│   │   ├── SummaryCards.tsx    # Tarjetas de resumen (Total horas, recargos, costo total)
│   │   └── ExportButton.tsx    # Botón de descarga con reporte estilizado
│   ├── lib/
│   │   ├── prisma.ts           # Cliente singleton de Prisma
│   │   ├── calculations.ts     # Motor matemático de segmentación de horas
│   │   ├── constants.ts        # Factores de ley 2026 y festivos colombianos
│   │   └── excel.ts            # Utilidad de generación de libro Excel (.xlsx)
│   └── types/
│       └── payroll.ts          # Interfaces TypeScript de tipos y resultados
├── package.json
├── tsconfig.json
└── tailwind.config.ts
```

---

## 3. Modelo de Base de Datos (Prisma Schema)

```prisma
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

generator client {
  provider = "prisma-client-js"
}

model Employee {
  id             String    @id @default(uuid())
  documentNumber String    @unique
  name           String
  position       String
  baseSalary     Float     // Salario mensual en COP
  hourlyRate     Float     // Valor calculado o fijado de la hora ordinaria
  workHoursWeek  Float     @default(42.0) // 42 o 44 hrs según Ley 2101
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  workLogs       WorkLog[]
}

model WorkLog {
  id             String    @id @default(uuid())
  employeeId     String
  employee       Employee  @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  date           DateTime  // Fecha del turno
  startTime      String    // Formato "HH:mm" (ej. "07:00" o "22:00")
  endTime        String    // Formato "HH:mm" (ej. "16:00" o "06:00" día siguiente)
  crossesMidnight Boolean  @default(false)
  isHoliday      Boolean   @default(false) // Dominical o festivo nacional
  
  // Desglose de Horas calculadas
  regularHours   Float     @default(0.0) // HOD
  nightSurchargeHours Float @default(0.0) // Horas con Recargo Nocturno ordinario (RN)
  extraDayHours  Float     @default(0.0) // HED
  extraNightHours Float    @default(0.0) // HEN
  holidayDayHours Float    @default(0.0) // RDF
  holidayNightHours Float  @default(0.0) // RDFN
  extraHolidayDayHours Float @default(0.0) // HEDF
  extraHolidayNightHours Float @default(0.0) // HENF

  // Totales
  totalHours     Float     @default(0.0)
  totalPayment   Float     @default(0.0) // Monto total liquidado para este registro
  notes          String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}
```

---

## 4. Motor de Cálculo de Horas y Recargos (`lib/calculations.ts`)

El núcleo del sistema divide el intervalo entre `startTime` y `endTime` en segmentos de 1 hora (o fracciones de 15/30 min):
1. **Identificación de franja:** Clasifica cada minuto u hora en **Diurno (06:00 - 21:00)** o **Nocturno (21:00 - 06:00)**.
2. **Cruce de medianoche:** Maneja turnos nocturnos continuos (ej. 22:00 a 06:00) evaluando el cambio de día para días festivos/dominicales.
3. **Límite de jornada ordinaria diaria:** Las primeras $N$ horas de la jornada diaria (habitualmente 8 o 7 horas según jornada semanal de 42 hrs) se liquidan como ordinarias (con o sin recargo nocturno/festivo). Toda hora adicional posterior pasa automáticamente a la categoría de **hora extra** correspondiente.
4. **Liquidación monetaria:**
   $$\text{Pago} = \sum (\text{Horas del concepto} \times \text{Valor Hora} \times \text{Factor})$$

---

## 5. Plan de Ejecución Paso a Paso

```mermaid
flowchart TD
    A[Paso 1: Setup del Proyecto Next.js 15, Tailwind, Prisma] --> B[Paso 2: Modelado Prisma y SQLite `npx prisma db push`]
    B --> C[Paso 3: Motor de Cálculo `calculations.ts` con Reglas 2026]
    C --> D[Paso 4: API Routes y Componentes React UI]
    D --> E[Paso 5: Exportación a Excel con xlsx]
    E --> F[Verificación y Pruebas con Casos Reales]
```

### Paso 1: Configuración Inicial del Entorno
- Crear el proyecto Next.js 15 con App Router, TypeScript, Tailwind CSS y ESLint en la carpeta del proyecto.
- Instalar dependencias clave: `@prisma/client`, `prisma`, `lucide-react`, `xlsx`, `clsx`, `tailwind-merge`.

### Paso 2: Base de Datos y Persistencia
- Inicializar Prisma con SQLite (`dev.db`).
- Configurar `prisma/schema.prisma` con las tablas `Employee` y `WorkLog`.
- Ejecutar `npx prisma db push` y generar el cliente de Prisma.

### Paso 3: Implementación del Motor de Cálculo
- Escribir `src/lib/constants.ts` con los factores y recargos oficiales colombianos.
- Desarrollar `src/lib/calculations.ts` con soporte exhaustivo para:
  - Turnos normales diurnos (ej. 08:00 - 17:00).
  - Turnos nocturnos y que cruzan medianoche (ej. 20:00 - 04:00).
  - Turnos en domingos y festivos.
  - Horas extras diurnas y nocturnas ordinarias y festivas.
- Probar la función con casos de prueba conocidos para garantizar coincidencia al centavo con nómina real.

### Paso 4: Componentes de la Interfaz de Usuario
- **Modal de Empleados:** Registro de cédula, nombre, cargo, salario base y cálculo automático del valor/hora.
- **Formulario de Registro de Turnos:** Selectores de empleado, fecha, hora inicio, hora fin, check de dominical/festivo, con cálculo en tiempo real antes de guardar.
- **Tabla de Liquidación:** Vista tabular consolidada similar a Excel con badges de color por tipo de hora y totales acumulados.
- **KPI Summary Cards:** Tarjetas que muestran total horas ordinarias, extras, recargos y costo total a pagar.

### Paso 5: Módulo de Exportación a Excel
- Implementar la función de exportación en formato `.xlsx` usando la librería `xlsx`.
- Generar columnas idénticas a la planilla física tradicional: Cédula, Empleado, Fecha, Turno, HOD, RN, HED, HEN, RDF, RDFN, HEDF, HENF, Total Horas, Valor a Pagar.
