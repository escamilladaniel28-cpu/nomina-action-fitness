#!/usr/bin/env bash
set -euo pipefail

# Directorio raíz del proyecto
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKUP_DIR="${PROJECT_ROOT}/backups"

# Crear carpeta de backups si no existe
mkdir -p "${BACKUP_DIR}"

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

# Formato de fecha y hora: YYYY-MM-DD_HHmm
TIMESTAMP=$(date +"%Y-%m-%d_%H%M")
BACKUP_FILE="${BACKUP_DIR}/nomina_backup_${TIMESTAMP}.sql"

echo "========================================================"
echo "📦 Iniciando Backup de Base de Datos (Neon PostgreSQL)"
echo "📅 Fecha: $(date)"
echo "📁 Archivo de salida: ${BACKUP_FILE}"
echo "========================================================"

# Verificar herramienta pg_dump
if ! command -v pg_dump &> /dev/null; then
  echo "⚠️ Advertencia: 'pg_dump' no se encontró en el PATH actual."
  echo "Asegúrate de tener PostgreSQL instalado o sus herramientas cliente en PATH."
  echo "Intentando ejecutar pg_dump..."
fi

# Ejecutar pg_dump limpio con opciones recomendadas para migraciones/restauración segura
pg_dump "${DB_URI}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --quote-all-identifiers \
  --file="${BACKUP_FILE}"

echo "========================================================"
echo "✅ Backup completado exitosamente!"
echo "📄 Archivo generado: ${BACKUP_FILE}"
if [ -f "${BACKUP_FILE}" ]; then
  FILE_SIZE=$(ls -lh "${BACKUP_FILE}" | awk '{print $5}')
  echo "📊 Tamaño del backup: ${FILE_SIZE}"
fi
echo "========================================================"
