# 💼 PLANILLA-MVP | Action Fitness (Backend & Frontend)

Sistema integral de gestión de nómina y liquidación de turnos diseñado a la medida para **Action Fitness**. Resuelve la complejidad de la liquidación quincenal en Colombia, garantizando precisión matemática al centavo, cumplimiento estricto del Código Sustantivo del Trabajo (CST) y auditoría de cierres contables.

## 🔗 Enlace a Producción
- **Aplicación en Vivo:** [https://nomina-action-fitness.vercel.app](https://nomina-action-fitness.vercel.app)

## 👥 Roles del Sistema
*   **Administrador/Gerencia:** Acceso total. Puede crear empleados, registrar turnos, visualizar el dashboard ejecutivo, generar PDFs, cerrar quincenas y ver auditorías.
*   **Coach/Empleado:** (Visualización) Consulta de sus turnos asignados y desprendibles de pago.

## 🏗️ Decisiones Arquitectónicas y Retos Técnicos Resueltos

Este proyecto no es un CRUD básico; requirió resolver problemas de negocio reales:

1. **Precisión de Punto Flotante (Finanzas):** En lugar de redondear la tarifa por hora (lo que genera pérdidas de miles de pesos en el total), se implementó un motor que opera con los decimales completos y **solo redondea en el resultado final** (`Math.round`).
2. **Blindaje Legal IBC (Ley 100 de 1993):** El sistema calcula dinámicamente el Ingreso Base de Cotización. Si un empleado no alcanza el mínimo legal en días trabajados, el sistema aplica el piso del SMMLV proporcional para evitar sanciones legales.
3. **Auditoría e Inmutabilidad:** Se implementó un modelo `PayrollPeriod` que bloquea (HTTP 403) cualquier intento de edición, creación o borrado de turnos pertenecientes a una quincena ya cerrada y pagada.
4. **Generación de Documentos:** Uso de `jsPDF` para generar desprendibles con diseño corporativo "Pixel-Perfect" en el cliente.

## 🛠️ Stack Tecnológico

*   **Framework:** Next.js (App Router, Server Actions / Route Handlers)
*   **Lenguaje:** TypeScript (Strict mode, 0 `any`)
*   **Base de Datos:** PostgreSQL (Neon Serverless)
*   **ORM:** Prisma
*   **Estilos:** Tailwind CSS
*   **Librerías Clave:** `recharts` (Analítica), `jspdf` (PDFs), `date-fns` (Manejo de fechas), `zod` (Validaciones).

## 📂 Estructura del Proyecto

```text
src/
 ├── app/               # Rutas (App Router)
 │   ├── admin/         # Dashboard Gerencial (Protegido)
 │   └── api/           # Endpoints (work-logs, payroll-periods, employees)
 ├── components/        # UI (PaySlipModal, ExecutiveDashboard, etc.)
 ├── lib/               # Lógica pura de negocio
 │   ├── calculations.ts # ⚠️ Motor matemático y fórmulas CST
 │   ├── payslip-pdf.ts  # Generador de PDF (jsPDF)
 │   └── payroll-utils.ts# Utilidades de bloqueo de quincena
 └── prisma/            # Esquema de DB y seed
```

## ⚙️ Ejecución Local

1. **Clonar e instalar:**
   ```bash
   git clone <URL_DEL_REPO>
   cd PLANILLA-MVP
   npm install
   ```

2. **Variables de Entorno (`.env`):**
   ```env
   DATABASE_URL="postgresql://usuario:password@host:5432/db"
   ```

3. **Base de datos:**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. **Ejecutar en desarrollo:**
   ```bash
   npm run dev
   ```

## 📜 Scripts Disponibles (`package.json`)

*   `npm run dev`: Levanta el servidor en modo desarrollo.
*   `npm run build`: Compila el proyecto para producción (verifica tipos de TS).
*   `npm run start`: Ejecuta el build de producción.
*   `npm run lint`: Ejecuta ESLint para buscar errores de código.

## 🧪 Suite de Pruebas Automatizadas (QA)

El proyecto cuenta con un script de validación (`test_all_payslips.ts`) que simula 11 escenarios reales de liquidación (quincenas de Milton y Jorge) para asegurar que la matemática no se rompa al hacer cambios en el código.

```bash
# Ejecutar pruebas de regresión
npx tsx test_all_payslips.ts
```
*(Salida esperada: 11/11 volantes validados con $0 pesos de diferencia).*

## 🚀 Despliegue
La base de datos está alojada en **Neon (PostgreSQL)** y la aplicación web en **Vercel**.

## 👨💻 Autor
**Milton Daniel Escamilla** - *Coder en RIWI*
