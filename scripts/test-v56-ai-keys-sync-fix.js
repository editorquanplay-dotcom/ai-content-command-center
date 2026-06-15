const fs = require('fs');
const path = require('path');

const root = process.cwd();
function read(file) {
  return fs.readFileSync(path.join(root, file), 'utf8');
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const syncLib = read('src/lib/api-keys-sheet-sync.ts');
assert(syncLib.includes('AI_KEYS_WEBAPP_URL'), 'Missing AI_KEYS_WEBAPP_URL fallback');
assert(syncLib.includes('MASTER_CONTENT_WEBAPP_URL'), 'Missing MASTER_CONTENT_WEBAPP_URL fallback');
assert(syncLib.includes('CONTENT_WEBAPP_URL'), 'Missing CONTENT_WEBAPP_URL fallback');
assert(syncLib.includes('getAiKeysSheetSyncStatus'), 'Missing sync status export');
assert(syncLib.includes('WebApp hiện tại chưa hỗ trợ action AI_API_KEYS'), 'Missing unsupported-action guidance');

const apiRoute = read('src/app/api/ai-keys/route.ts');
assert(apiRoute.includes('sheet_sync_status'), 'GET /api/ai-keys must return sheet_sync_status');
assert(apiRoute.includes('getAiKeysSheetSyncStatus'), 'Route must import sync status');

const page = read('src/app/(workspace)/account/api-keys/page.tsx');
assert(page.includes('setWarning'), 'API keys page must render warnings separately');
assert(page.includes('Đồng bộ sheet AI_API_KEYS'), 'API keys page must show sync status');
assert(page.includes('bg-amber-50'), 'Warnings must be shown in amber UI');

const gas = read('google-apps-script/content_studio_sync_webapp_v56_ai_keys.gs');
assert(gas.includes("upsert_ai_api_key"), 'Combined Apps Script missing upsert_ai_api_key action');
assert(gas.includes("delete_ai_api_key"), 'Combined Apps Script missing delete_ai_api_key action');
assert(gas.includes("list_ai_api_keys"), 'Combined Apps Script missing list_ai_api_keys action');
assert(gas.includes("AI_API_KEYS"), 'Combined Apps Script missing AI_API_KEYS sheet');

console.log('PASS V5.6: AI_API_KEYS sync fallback, UI warning, and combined Apps Script are wired.');
