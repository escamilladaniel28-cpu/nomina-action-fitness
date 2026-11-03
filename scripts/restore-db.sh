#!/usr/bin/env bash
set -euo pipefail

# Directorio raíz del proyecto
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKUP_DIR="${PROJECT_ROOT}/backups"

if [ ! -d "${BACKUP_DIR}" ]; then
  echo "❌ Error: La carpeta '${BACKUP_DIR}' no existe."
  exit 1
fi

# Cargar variable DIRECT_URL desde .env.local o .env si no existe en el entorno
if [ -z "${DIRECT_URL:-}" ]; then
  for env_file in "${PROJECT_ROOT}/.env.local" "${PROJECT_ROOT}/.env"; do
    if [ -f "$env_file" ]; then
      val=$(grep -E '^DIRECT_URL=' "$env_file" | head -n 1 | cut -d '=' -f2- | sed -e 's/^[[:space:]]*["'"'"']//' -e 's/["'"'"'][[:space:]]*$//' -e 's/\r$//')
      if [ -n "$val" ]; then
        DIRECT_URL="$val"
        break
      fi
    fi
  done
fi

# Fallback a DATABASE_URL si DIRECT_URL no estuviera configurada
DB_URI="${DIRECT_URL:-${DATABASE_URL:-}}"

if [ -z "${DB_URI}" ]; then
  echo "❌ Error: La variable DIRECT_URL no está configurada ni en el entorno ni en .env.local / .env"
  exit 1
fi

# Obtener el archivo .sql más reciente en la carpeta backups/
LATEST_BACKUP=$(ls -t "${BACKUP_DIR}"/nomina_backup_*.sql 2>/dev/null | head -n 1 || true)

# Si no hay con el prefijo nomina_backup_, buscar cualquier .sql
if [ -z "${LATEST_BACKUP}" ] || [ ! -f "${LATEST_BACKUP}" ]; then
  LATEST_BACKUP=$(ls -t "${BACKUP_DIR}"/*.sql 2>/dev/null | head -n 1 || true)
fi

if [ -z "${LATEST_BACKUP}" ] || [ ! -f "${LATEST_BACKUP}" ]; then
  echo "❌ Error: No se encontraron archivos de backup (.sql) en '${BACKUP_DIR}'."
  exit 1
fi

BACKUP_FILENAME=$(basename "${LATEST_BACKUP}")

echo "========================================================"
echo "⚠️  ADVERTENCIA DE SEGURIDAD - RESTAURACIÓN DE BD"
echo "========================================================"
echo "Se restaurará la base de datos usando el backup más reciente:"
echo "📄 Archivo: ${BACKUP_FILENAME}"
echo "📁 Ruta completa: ${LATEST_BACKUP}"
echo ""
echo "Esta acción sobreescribirá las tablas y registros actuales con"
echo "los contenidos de dicho backup."
echo "========================================================"

# Confirmación interactiva si el shell es interactivo
if [ -t 0 ]; then
  read -r -p "¿Estás seguro de continuar con la restauración? (escribe 'si' para confirmar): " CONFIRMATION
  if [ "${CONFIRMATION}" != "si" ] && [ "${CONFIRMATION}" != "SI" ] && [ "${CONFIRMATION}" != "yes" ]; then
    echo "🚫 Operación de restauración cancelada por el usuario."
    exit 0
  fi
fi

# Verificar herramienta psql
if ! command -v psql &> /dev/null; then
  WIN_PSQL=$(find "/mnt/c/Program Files/PostgreSQL" -name "psql.exe" 2>/dev/null | head -n 1 || true)
  if [ -n "${WIN_PSQL}" ]; then
    PSQL_CMD="${WIN_PSQL}"
  else
    echo "========================================================"
    echo "❌ Error: 'psql' no está instalado en este entorno."
    echo "========================================================"
    echo "👉 Para solucionarlo, ejecuta este comando en tu terminal:"
    echo "   sudo apt update && sudo apt install -y postgresql-client"
    echo "========================================================"
    exit 1
  fi
else
  PSQL_CMD="psql"
fi

echo "🔄 Ejecutando restauración con psql..."
"${PSQL_CMD}" "${DB_URI}" -f "${LATEST_BACKUP}"

echo "========================================================"
echo "✅ Base de datos restaurada exitosamente desde ${BACKUP_FILENAME}"
echo "========================================================"
