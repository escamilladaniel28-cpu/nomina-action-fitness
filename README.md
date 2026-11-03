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
| `DATABASE_URL` | Cadena de conexión agrupada a PostgreSQL (Pooler / Transaction mode). | En el panel de [Neon.tech](https://neon.tech) o [Supabase](https://supabase.com). Formato: `postgresql://user:pass@host:6543/db?pgbouncer=true` |
| `DIRECT_URL` | Cadena de conexión directa a PostgreSQL (Session mode, puerto 5432). Requerida por Prisma para migraciones y `db push`. | En el panel de Neon/Supabase ("Direct connection"). Formato: `postgresql://user:pass@host:5432/db` |
| `NEXTAUTH_SECRET` | Clave secreta para firmar y verificar tokens de sesión JWT en NextAuth. | Generar en consola con `openssl rand -base64 32` |
| `NEXTAUTH_URL` | URL canónica de despliegue de la aplicación. | `http://localhost:3000` en desarrollo o la URL de producción (ej. `https://nomina-action-fitness.vercel.app`) |
| `NEXT_PUBLIC_ADMIN_PIN` *(opcional)* | PIN de seguridad predeterminado para el acceso 2FA de Administrador. | Por defecto `2828` |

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

El proyecto cuenta con una suite completa de pruebas automatizadas con **Vitest** (`src/lib/__tests__/calculations.test.ts`) que simula 11 escenarios y volantes de pago reales de la empresa, verificando la coincidencia matemática al centavo ($0 pesos de diferencia) y el ajuste exacto de recargo nocturno de 26h ($75.873 COP).

*   `npm run test`: Ejecuta la suite de pruebas unitarias y de integración con Vitest.
*   `npm run dev`: Servidor en modo desarrollo con recarga rápida.
*   `npm run build`: Compila el proyecto para producción y valida tipos TypeScript.
*   `npm run db:reset-demo`: Resetea turnos y colaboradores demo post-presentación gerencial.

---

## 👥 Acceso y Roles: Portal de Colaboradores y Gerencia

A diferencia de modelos rígidos centralizados, la plataforma incorpora **acceso para empleados y administradores**:

*   **Portal de Colaboradores (Empleados / Coaches):**
    *   **Inicio de sesión personal:** Ingreso mediante correo institucional o número de cédula de ciudadanía.
    *   **Registro de turnos:** Formulario interactivo con previsualización matemática en tiempo real de devengados según horarios y festivos.
    *   **Desprendibles de pago:** Consulta y descarga directa de su comprobante de pago quincenal oficial en PDF ("Ver Mi Desprendible").
    *   **Gestión de credenciales:** Opción de cambiar su contraseña personal.
    *   **Registro público (`/register`):** Nuevos empleados pueden solicitar cuenta, la cual queda en estado `PENDING` hasta ser aprobada y asignada a una sede por la Gerencia.
    *   **Aislamiento de seguridad:** Los empleados únicamente pueden ver y registrar turnos vinculados a su propio `employeeId`.

*   **Portal Gerencial (Modo Administrador):**
    *   **Doble factor (PIN 2FA):** Acceso protegido mediante contraseña y PIN numérico de 4 dígitos.
    *   **Consolidado mensual y quincenal:** Supervisión de todas las sedes de Barranquilla (Viva, Plaza Campestre, Altos Prado, Calle 77).
    *   **Cierres contables inmutables:** Flujo de estados `EN_CURSO` → `CERRADA` → `PAGADA`.
    *   **Importación masiva y exportación:** Carga de empleados en Excel y generación de planillas multi-pestaña.

---

## ⚠️ Fuera del Alcance (Por decisión de diseño)

Para mantener el MVP ágil y enfocado en el core financiero, las siguientes funcionalidades se dejaron fuera de esta iteración:
*   **Integración con dispersión bancaria directa:** El pago real se ejecuta mediante el reporte contable y archivo plano para el banco; no se conecta vía API bancaria directa en esta fase.
*   **Módulo de ausentismo complejo:** Las incapacidades y licencias se registran como novedades directas sobre el IBC sin flujo multinivel de aprobación médica.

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
