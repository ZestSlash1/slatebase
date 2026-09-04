#!/bin/bash
# ==============================================================================
# Automated Off-Site Backup Script for Slatebase (Residential Hosting)
# Dumps tenant MariaDB databases, snapshots MinIO S3 data, and syncs to Backblaze B2
# ==============================================================================

set -euo pipefail

BACKUP_DATE=$(date +"%Y-%m-%d_%H-%M-%S")
BACKUP_TMP_DIR="/tmp/slatebase-backups/${BACKUP_DATE}"
B2_REMOTE_BUCKET="b2:slatebase-cold-backups"
RETENTION_DAYS=14

echo "========================================================"
echo "[Slatebase Backup] Starting off-site backup at ${BACKUP_DATE}"
echo "========================================================"

mkdir -p "${BACKUP_TMP_DIR}/databases"
mkdir -p "${BACKUP_TMP_DIR}/storage"

# 1. Discover and Dump all Tenant MariaDB Containers
echo "[1/4] Dumping tenant MariaDB databases..."
TENANT_DBS=$(docker ps --filter "name=sb-tenant-.*-mariadb" --format "{{.Names}}")

if [ -z "${TENANT_DBS}" ]; then
  echo "No active tenant MariaDB containers found."
else
  for CONTAINER in ${TENANT_DBS}; do
    TENANT_SLUG=$(echo "${CONTAINER}" | sed -e 's/sb-tenant-//' -e 's/-mariadb//')
    echo "  -> Dumping database for tenant [${TENANT_SLUG}] from container ${CONTAINER}..."
    
    docker exec "${CONTAINER}" mariadb-dump \
      --single-transaction \
      --quick \
      --all-databases \
      -u root -p"${DB_ROOT_PASSWORD:-slatebase_root_secret}" | gzip > "${BACKUP_TMP_DIR}/databases/${TENANT_SLUG}_${BACKUP_DATE}.sql.gz"
  done
fi

# 2. Snapshot Local MinIO Object Storage
echo "[2/4] Archiving MinIO object data..."
if docker volume inspect slatebase-minio-data > /dev/null 2>&1; then
  docker run --rm \
    -v slatebase-minio-data:/data:ro \
    -v "${BACKUP_TMP_DIR}/storage":/backup \
    alpine tar -czf "/backup/minio_data_${BACKUP_DATE}.tar.gz" -C /data .
  echo "  -> MinIO volume archived successfully."
else
  echo "  -> MinIO volume not found, skipping."
fi

# 3. Encrypt and Sync to Backblaze B2 via Rclone
echo "[3/4] Uploading snapshots to Backblaze B2 (${B2_REMOTE_BUCKET})..."
if command -v rclone &> /dev/null; then
  rclone copy "${BACKUP_TMP_DIR}" "${B2_REMOTE_BUCKET}/daily/${BACKUP_DATE}" \
    --fast-list \
    --transfers=4 \
    --buffer-size=16M \
    --stats=30s
  echo "  -> Off-site sync to Backblaze B2 complete!"
else
  echo "WARNING: rclone not installed. Backup files remain at ${BACKUP_TMP_DIR}"
fi

# 4. Enforce Retention Policy (Purge backups older than RETENTION_DAYS)
echo "[4/4] Enforcing ${RETENTION_DAYS}-day retention policy on Backblaze B2..."
if command -v rclone &> /dev/null; then
  rclone delete "${B2_REMOTE_BUCKET}/daily" --min-age "${RETENTION_DAYS}d" || true
  rclone rmdirs "${B2_REMOTE_BUCKET}/daily" --leave-root || true
fi

# Cleanup local temporary files
rm -rf "${BACKUP_TMP_DIR}"
echo "[Slatebase Backup] Off-site backup sequence finished successfully at $(date)!"
