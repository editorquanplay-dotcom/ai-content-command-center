#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/ai-content-app}"
cd "$APP_DIR"

BACKUP_DIR="/var/www/backups/v62-app-to-n8n-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

cp src/app/api/publish/route.ts "$BACKUP_DIR/publish-route.ts" 2>/dev/null || true
cp src/components/content-studio/ContentEditModal.tsx "$BACKUP_DIR/ContentEditModal.tsx" 2>/dev/null || true
cp .env "$BACKUP_DIR/.env" 2>/dev/null || true

echo "Backup saved: $BACKUP_DIR"

# Add env placeholders if missing
grep -q "^N8N_PUBLISH_WEBHOOK_URL=" .env || echo 'N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish-v62"' >> .env
grep -q "^N8N_WEBHOOK_SECRET=" .env || echo 'N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"' >> .env
grep -q "^CONTENT_CALENDAR_SHEET_NAME=" .env || echo 'CONTENT_CALENDAR_SHEET_NAME="Calendar page"' >> .env
grep -q "^CHANNEL_SETTINGS_SHEET_NAME=" .env || echo 'CHANNEL_SETTINGS_SHEET_NAME="Quan ly Page"' >> .env

echo "V62 note:"
echo "- Replace src/app/api/publish/route.ts with a route that only calls n8n."
echo "- Do not publish directly from Next.js server."
echo "- n8n must update Calendar page after publish."
echo
echo "This script is a safe installer skeleton. Read V62_OPTIMIZED_FLOW.md before replacing production files."
