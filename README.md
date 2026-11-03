# 💼 PLANILLA-MVP | Action Fitness

Sistema integral de gestión de nómina y liquidación de turnos diseñado a la medida para **Action Fitness**. Resuelve la complejidad de la liquidación quincenal en Colombia, garantizando precisión matemática al centavo, cumplimiento estricto del Código Sustantivo del Trabajo (CST) y auditoría de cierres contables.

![Dashboard Ejecutivo](./docs/dashboard.png)
*(Arriba: Panel de control financiero con analítica de sedes y recargos).*

🔗 **Demo en Producción:** [https://nomina-action-fitness.vercel.app](https://nomina-action-fitness.vercel.app)

---

## 🔄 Ciclo de Vida de una Quincena (Workflow)

El sistema implementa un flujo de estados estricto para garantizar la integridad financiera:

```mermaid
stateDiagram-v2
    [*] --> EN_CURSO: Creación de Turnos
    EN_CURSO --> CERRADA: Cierre de Quincena (Gerencia)
    CERRADA --> EN_CURSO: Reapertura Controlada (Súper Admin)
    note right of CERRADA: Inmutabilidad garantizada (API retorna HTTP 403 ante modificaciones).
```

---

## 🏗️ Decisiones Arquitectónicas y Retos Técnicos

Este proyecto no es un CRUD básico; requirió resolver problemas de negocio y matemáticas reales:

1. **Precisión de Punto Flotante (Finanzas):** En lugar de redondear la tarifa por hora (lo que genera pérdidas de miles de pesos en el total), se implementó un motor que opera con los decimales completos y **solo redondea en el resultado final** (`Math.round`). Esto evitó discrepancias contables.
2. **Blindaje Legal IBC (Ley 100 de 1993):** El sistema calcula dinámicamente el Ingreso Base de Cotización. Si un empleado no alcanza el mínimo legal en días trabajados, el sistema aplica el piso del SMMLV proporcional para evitar sanciones legales.
3. **Auditoría e Inmutabilidad:** Se implementó un modelo `PayrollPeriod` que bloquea cualquier intento de edición, creación o borrado de turnos pertenecientes a una quincena ya cerrada y pagada.
4. **Generación de Documentos (Client-Side):** Uso de `jsPDF` para generar desprendibles con diseño corporativo "Pixel-Perfect" sin sobrecargar el servidor.

---

## 🛠️ Stack Tecnológico

*   **Framework:** Next.js (App Router), React
*   **Lenguaje:** TypeScript (Strict mode)
*   **Base de Datos:** PostgreSQL (Neon) + Prisma ORM
*   **Estilos:** Tailwind CSS
*   **Librerías:** Recharts (gráficas), jsPDF (reportes), date-fns, zod

---

## 📂 Estructura del Proyecto

```text
src/
 ├── app/               # Rutas de Next.js (App Router)
 │   ├── admin/         # Dashboard gerencial y gestión
 │   └── api/           # Endpoints (work-logs, payroll-periods)
 ├── components/        # Componentes UI (PaySlipModal, Dashboard)
 ├── lib/               # Lógica pura (calculations.ts, payslip-pdf.ts)
 └── prisma/            # Esquema de DB y migraciones
```

---

## ⚙️ Variables de Entorno (`.env`)

Para ejecutar el proyecto, necesitas crear un archivo `.env` basado en esta tabla:

| Variable | Descripción | Dónde obtenerla |
| :--- | :--- | :--- |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. | En el panel de [Neon.tech](https://neon.tech), sección "Connection Details". Formato: `postgresql://user:pass@host/db` |
| `JWT_SECRET` *(opcional)* | Semilla para firmar tokens de sesión (si aplica autenticación). | Generar con `openssl rand -base64 32` |

---

## 🚀 Instalación y Ejecución Local

1. **Clonar e instalar dependencias:**
   ```bash
   git clone <URL_DEL_REPO>
   cd PLANILLA-MVP
   npm install
   ```

2. **Configurar variables de entorno:** Crea el `.env` (ver tabla arriba).

3. **Sincronizar base de datos:**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. **Levantar servidor:**
   ```bash
   npm run dev
   ```

---

## 🧪 Pruebas de Calidad (QA) y Scripts

El proyecto cuenta con un script de validación (`test_all_payslips.ts`) que simula 11 escenarios reales de liquidación para asegurar que la matemática no se rompa al hacer cambios en el código.

*   `npm run dev`: Servidor en modo desarrollo.
*   `npm run build`: Compila el proyecto para producción (valida TypeScript).
*   `npx tsx test_all_payslips.ts`: Ejecuta la suite de pruebas (espera un resultado de 11/11 volantes con $0 pesos de diferencia).

---

## ⚠️ Fuera del Alcance (Por decisión de diseño)

Para mantener el MVP ágil y enfocado en el core financiero, las siguientes funcionalidades se dejaron fuera de esta iteración:
*   **Integración con APIs bancarias:** El pago real a los empleados se hace por fuera; el sistema solo genera el desprendible y el archivo de dispersión.
*   **Módulo de ausentismo complejo (vacaciones/incapacidades prolongadas):** Actualmente se ingresan como novedades manuales, pero no hay un flujo de aprobación de RRHH automatizado.
*   **Autenticación de empleados:** Los empleados no entran al sistema; es un modelo B2B donde solo la Gerencia y administradores operan la plataforma.

---

## 🗺️ Roadmap (Próximos pasos)
- [ ] Exportación de la quincena liquidada a Excel/CSV para contabilidad.
- [ ] Envío masivo de desprendibles a los correos de los empleados al cerrar la quincena.
- [ ] Notificaciones automáticas vía WhatsApp/Slack a la gerencia sobre picos de recargos nocturnos.

---

## 📄 Licencia y Propiedad
Este es un software propietario desarrollado exclusivamente para **Action Fitness**. No se permite su distribución, copia o uso comercial sin autorización expresa de la gerencia de la compañía.

## 👨💻 Autor
**Milton Daniel Escamilla** - *Coder en RIWI*
