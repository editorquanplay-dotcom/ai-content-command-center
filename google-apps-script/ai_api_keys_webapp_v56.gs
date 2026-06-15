/**
 * V5.6 AI API Keys WebApp
 * Deploy as Web app and set AI_KEYS_WEBAPP_URL in .env, or use content_studio_sync_webapp_v56_ai_keys.gs and CONTENT_WEBAPP_URL.
 * This script stores encrypted API keys in a shared sheet named AI_API_KEYS.
 */
const AI_KEYS_CONFIG = {
  secret: 'content_secret_1996',
  sheetName: 'AI_API_KEYS',
};

const AI_KEYS_HEADERS = [
  'provider',
  'label',
  'provider_type',
  'base_url',
  'default_model',
  'models',
  'encrypted_key',
  'masked_key',
  'enabled',
  'is_default',
  'updated_at',
];

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (AI_KEYS_CONFIG.secret && payload.secret !== AI_KEYS_CONFIG.secret) {
      return json_({ ok: false, error: 'UNAUTHORIZED', message_vi: 'Sai secret WebApp.' });
    }

    const action = String(payload.action || '').trim();
    if (action === 'list_ai_api_keys') return json_(listAiApiKeys_());
    if (action === 'upsert_ai_api_key') return json_(upsertAiApiKey_(payload.item || payload));
    if (action === 'delete_ai_api_key') return json_(deleteAiApiKey_(payload.provider));

    return json_({ ok: false, error: 'UNSUPPORTED_ACTION', message_vi: 'Action không được hỗ trợ: ' + action });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err), message_vi: 'WebApp AI API Keys bị lỗi.' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(AI_KEYS_CONFIG.sheetName);
  if (!sh) sh = ss.insertSheet(AI_KEYS_CONFIG.sheetName);
  ensureHeaders_(sh);
  return sh;
}

function ensureHeaders_(sh) {
  const current = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), AI_KEYS_HEADERS.length)).getValues()[0] : [];
  const needsHeader = current.filter(String).length === 0 || current[0] !== AI_KEYS_HEADERS[0];
  if (needsHeader) {
    sh.getRange(1, 1, 1, AI_KEYS_HEADERS.length).setValues([AI_KEYS_HEADERS]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, AI_KEYS_HEADERS.length).setFontWeight('bold').setBackground('#f1f5f9');
  }
}

function headerMap_(sh) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const map = {};
  headers.forEach((h, i) => { map[h.trim()] = i + 1; });
  return map;
}

function normalizeBool_(value) {
  const text = String(value || '').trim().toLowerCase();
  return ['true', '1', 'yes', 'y', 'bật', 'bat'].indexOf(text) >= 0;
}

function rowToItem_(headers, row, rowNumber) {
  const obj = { row_number: rowNumber };
  headers.forEach((h, i) => { obj[String(h).trim()] = row[i]; });
  obj.enabled = normalizeBool_(obj.enabled);
  obj.is_default = normalizeBool_(obj.is_default);
  return obj;
}

function listAiApiKeys_() {
  const sh = sheet_();
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return { ok: true, sheet: AI_KEYS_CONFIG.sheetName, total: 0, items: [] };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const rows = sh.getRange(2, 1, lastRow - 1, sh.getLastColumn()).getValues();
  const items = rows
    .map((row, index) => rowToItem_(headers, row, index + 2))
    .filter((item) => String(item.provider || '').trim());
  return { ok: true, sheet: AI_KEYS_CONFIG.sheetName, total: items.length, items };
}

function upsertAiApiKey_(item) {
  const provider = String(item.provider || '').trim();
  if (!provider) return { ok: false, error: 'MISSING_PROVIDER', message_vi: 'Thiếu provider.' };

  const sh = sheet_();
  const map = headerMap_(sh);
  const lastRow = sh.getLastRow();
  let rowNumber = 0;
  if (lastRow >= 2) {
    const providers = sh.getRange(2, map.provider, lastRow - 1, 1).getValues().map((r) => String(r[0] || '').trim());
    const idx = providers.findIndex((v) => v === provider);
    if (idx >= 0) rowNumber = idx + 2;
  }
  if (!rowNumber) rowNumber = lastRow + 1;

  if (String(item.is_default || '').toUpperCase() === 'TRUE') {
    if (lastRow >= 2 && map.is_default) sh.getRange(2, map.is_default, lastRow - 1, 1).setValue('FALSE');
  }

  const values = AI_KEYS_HEADERS.map((header) => item[header] !== undefined ? item[header] : '');
  sh.getRange(rowNumber, 1, 1, AI_KEYS_HEADERS.length).setValues([values]);
  sh.autoResizeColumns(1, AI_KEYS_HEADERS.length);
  return { ok: true, action: 'upsert_ai_api_key', row_number: rowNumber, provider };
}

function deleteAiApiKey_(provider) {
  provider = String(provider || '').trim();
  if (!provider) return { ok: false, error: 'MISSING_PROVIDER', message_vi: 'Thiếu provider.' };
  const sh = sheet_();
  const map = headerMap_(sh);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return { ok: true, deleted: false, provider };
  const providers = sh.getRange(2, map.provider, lastRow - 1, 1).getValues().map((r) => String(r[0] || '').trim());
  const idx = providers.findIndex((v) => v === provider);
  if (idx < 0) return { ok: true, deleted: false, provider };
  sh.deleteRow(idx + 2);
  return { ok: true, deleted: true, provider };
}
