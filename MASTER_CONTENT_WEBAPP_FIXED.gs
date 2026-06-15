const MASTER_CONFIG = {
  secret: 'dev-master-content-secret-123456',
  sheetName: 'Master_Content',
  fallbackFirstSheet: true
};

function doPost(e) {
  try {
    const payload = parsePayload_(e);

    if (payload.secret !== MASTER_CONFIG.secret) {
      return json_({ ok: false, message_vi: 'Sai secret' });
    }

    const action = String(payload.action || '').trim();

    if (action === 'list_master_content') {
      return json_({
        ok: true,
        action,
        message_vi: 'Đã đọc Master Content',
        ...listMasterContent_()
      });
    }

    if (action === 'upsert_master_content') {
      const result = upsertMasterContent_(payload.item || payload);
      return json_({
        ok: true,
        action,
        message_vi: 'Đã thêm/cập nhật Master Content',
        ...result
      });
    }

    if (action === 'delete_master_content') {
      const result = deleteMasterContent_(payload);
      return json_({
        ok: true,
        action,
        message_vi: 'Đã xóa Master Content',
        ...result
      });
    }

    return json_({ ok: false, message_vi: 'Action không được hỗ trợ: ' + action });
  } catch (err) {
    return json_({ ok: false, message_vi: err && err.message ? err.message : String(err) });
  }
}

function parsePayload_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try { return JSON.parse(e.postData.contents); } catch (err) { return {}; }
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getMasterSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(MASTER_CONFIG.sheetName);

  if (!sheet && MASTER_CONFIG.fallbackFirstSheet) sheet = ss.getSheets()[0];
  if (!sheet) sheet = ss.insertSheet(MASTER_CONFIG.sheetName);

  ensureHeaders_(sheet, [
    'STT',
    'TÊN KÊNH',
    'NỀN TẢNG',
    'MỤC TIÊU',
    'CÔNG THỨC VIẾT BÀI',
    'CONTENT BUCKET',
    'CONTENT PILLAR',
    'CONTENT ANGLE',
    'BRAND PROFILE',
    'AUDIENCE PROFILE',
    'PRODUCT PROFILE',
    'PAIN POINTS',
    'TONE OF VOICE',
    'CONTENT TEMPLATE',
    'AI INSTRUCTIONS',
    'CHỦ ĐỀ',
    'THỨ ĐĂNG',
    'KEY MESSAGE',
    'DETAILED CONTENT',
    'CTA',
    'HASHTAG',
    'SOURCE_TYPE',
    'SOURCE_NAME',
    'SOURCE_ID',
    'CONFIDENCE_SCORE',
    'STATUS',
    'VERSION',
    'UPDATED_AT',
    'UPDATED_BY',
    'RAW_SUMMARY',
    'RECORD_ID'
  ]);

  return sheet;
}

function ensureHeaders_(sheet, headers) {
  if (sheet.getLastRow() < 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }

  const current = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
  const currentNorm = current.map(normalizeHeader_);

  headers.forEach(function(header) {
    if (currentNorm.indexOf(normalizeHeader_(header)) < 0) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
      current.push(header);
      currentNorm.push(normalizeHeader_(header));
    }
  });
}

function normalizeHeader_(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function findHeaderIndex_(headers, candidates) {
  const normalized = candidates.map(normalizeHeader_);
  for (let i = 0; i < headers.length; i++) {
    if (normalized.indexOf(normalizeHeader_(headers[i])) >= 0) return i;
  }
  return -1;
}

function getByHeader_(headers, row, candidates) {
  const index = findHeaderIndex_(headers, candidates);
  if (index < 0) return '';
  return row[index] || '';
}

function setByHeader_(sheet, headers, row, candidates, value) {
  const index = findHeaderIndex_(headers, candidates);
  if (index < 0) return false;
  sheet.getRange(row, index + 1).setValue(value || '');
  return true;
}

function listMasterContent_() {
  const sheet = getMasterSheet_();
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return { total: 0, items: [] };
  }

  const headers = values[0];
  const items = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];

    if (!row.some(function(cell) { return String(cell || '').trim() !== ''; })) {
      continue;
    }

    items.push({
      row_number: i + 1,
      record_id: getByHeader_(headers, row, ['RECORD_ID']),
      channel_name: getByHeader_(headers, row, ['TÊN KÊNH', 'channel_name']),
      platform: getByHeader_(headers, row, ['NỀN TẢNG', 'platform']),
      goal: getByHeader_(headers, row, ['MỤC TIÊU', 'goal']),
      formula: getByHeader_(headers, row, ['CÔNG THỨC VIẾT BÀI', 'formula']),
      content_bucket: getByHeader_(headers, row, ['CONTENT BUCKET', 'content_bucket']),
      content_pillar: getByHeader_(headers, row, ['CONTENT PILLAR', 'content_pillar']),
      content_angle: getByHeader_(headers, row, ['CONTENT ANGLE', 'content_angle']),
      brand_profile: getByHeader_(headers, row, ['BRAND PROFILE', 'HỒ SƠ THƯƠNG HIỆU', 'HO SO THUONG HIEU', 'brand_profile']),
      audience_profile: getByHeader_(headers, row, ['AUDIENCE PROFILE', 'CHÂN DUNG KHÁCH HÀNG', 'CUSTOMER PROFILE', 'audience_profile']),
      product_profile: getByHeader_(headers, row, ['PRODUCT PROFILE', 'HỒ SƠ SẢN PHẨM', 'product_profile']),
      pain_points: getByHeader_(headers, row, ['PAIN POINTS', 'NỖI ĐAU', 'pain_points']),
      tone_of_voice: getByHeader_(headers, row, ['TONE OF VOICE', 'GIỌNG VĂN', 'tone_of_voice']),
      content_template: getByHeader_(headers, row, ['CONTENT TEMPLATE', 'MẪU BỐ CỤC', 'BỐ CỤC', 'content_template']),
      ai_instructions: getByHeader_(headers, row, ['AI INSTRUCTIONS', 'YÊU CẦU AI', 'GHI CHÚ AI', 'ai_instructions']),
      hook: getByHeader_(headers, row, ['CHỦ ĐỀ', 'CHU DE', 'TOPIC', 'HOOK']),
      topic: getByHeader_(headers, row, ['CHỦ ĐỀ', 'CHU DE', 'TOPIC', 'HOOK']),
      weekdays: getByHeader_(headers, row, ['THỨ ĐĂNG', 'THU DANG', 'NGÀY TRONG TUẦN', 'WEEKDAYS']),
      key_message: getByHeader_(headers, row, ['KEY MESSAGE', 'key_message']),
      detailed_content: getByHeader_(headers, row, ['DETAILED CONTENT', 'detailed_content']),
      cta: getByHeader_(headers, row, ['CTA']),
      hashtag: getByHeader_(headers, row, ['HASHTAG']),
      source_type: getByHeader_(headers, row, ['SOURCE_TYPE']),
      source_name: getByHeader_(headers, row, ['SOURCE_NAME']),
      source_id: getByHeader_(headers, row, ['SOURCE_ID']),
      confidence_score: getByHeader_(headers, row, ['CONFIDENCE_SCORE']),
      status: getByHeader_(headers, row, ['STATUS']) || 'approved',
      version: getByHeader_(headers, row, ['VERSION']),
      raw_summary: getByHeader_(headers, row, ['RAW_SUMMARY'])
    });
  }

  return { total: items.length, items: items };
}

function upsertMasterContent_(item) {
  const sheet = getMasterSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  let recordId = String(item.record_id || '').trim();
  if (!recordId) recordId = Utilities.getUuid();

  const recordCol = findHeaderIndex_(headers, ['RECORD_ID', 'record_id']);
  let targetRow = -1;

  if (recordCol >= 0) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][recordCol] || '').trim() === recordId) {
        targetRow = i + 1;
        break;
      }
    }
  }

  if (targetRow < 0 && item.row_number) targetRow = Number(item.row_number);
  if (targetRow < 2 || isNaN(targetRow)) targetRow = sheet.getLastRow() + 1;

  setByHeader_(sheet, headers, targetRow, ['STT'], targetRow - 1);
  setByHeader_(sheet, headers, targetRow, ['TÊN KÊNH', 'channel_name'], item.channel_name);
  setByHeader_(sheet, headers, targetRow, ['NỀN TẢNG', 'platform'], item.platform);
  setByHeader_(sheet, headers, targetRow, ['MỤC TIÊU', 'goal'], item.goal);
  setByHeader_(sheet, headers, targetRow, ['CÔNG THỨC VIẾT BÀI', 'formula'], item.formula);
  setByHeader_(sheet, headers, targetRow, ['CONTENT BUCKET', 'content_bucket'], item.content_bucket);
  setByHeader_(sheet, headers, targetRow, ['CONTENT PILLAR', 'content_pillar'], item.content_pillar);
  setByHeader_(sheet, headers, targetRow, ['CONTENT ANGLE', 'content_angle'], item.content_angle);
  setByHeader_(sheet, headers, targetRow, ['BRAND PROFILE', 'HỒ SƠ THƯƠNG HIỆU', 'brand_profile'], item.brand_profile);
  setByHeader_(sheet, headers, targetRow, ['AUDIENCE PROFILE', 'CHÂN DUNG KHÁCH HÀNG', 'CUSTOMER PROFILE', 'audience_profile'], item.audience_profile || item.customer_profile);
  setByHeader_(sheet, headers, targetRow, ['PRODUCT PROFILE', 'HỒ SƠ SẢN PHẨM', 'product_profile'], item.product_profile);
  setByHeader_(sheet, headers, targetRow, ['PAIN POINTS', 'NỖI ĐAU', 'pain_points'], item.pain_points);
  setByHeader_(sheet, headers, targetRow, ['TONE OF VOICE', 'GIỌNG VĂN', 'tone_of_voice'], item.tone_of_voice);
  setByHeader_(sheet, headers, targetRow, ['CONTENT TEMPLATE', 'MẪU BỐ CỤC', 'BỐ CỤC', 'content_template'], item.content_template);
  setByHeader_(sheet, headers, targetRow, ['AI INSTRUCTIONS', 'YÊU CẦU AI', 'GHI CHÚ AI', 'ai_instructions'], item.ai_instructions);
  setByHeader_(sheet, headers, targetRow, ['CHỦ ĐỀ', 'CHU DE', 'TOPIC', 'HOOK'], item.hook || item.topic);
  setByHeader_(sheet, headers, targetRow, ['THỨ ĐĂNG', 'THU DANG', 'NGÀY TRONG TUẦN', 'WEEKDAYS'], item.weekdays);
  setByHeader_(sheet, headers, targetRow, ['KEY MESSAGE', 'key_message'], item.key_message);
  setByHeader_(sheet, headers, targetRow, ['DETAILED CONTENT', 'detailed_content'], item.detailed_content);
  setByHeader_(sheet, headers, targetRow, ['CTA'], item.cta);
  setByHeader_(sheet, headers, targetRow, ['HASHTAG'], item.hashtag);
  setByHeader_(sheet, headers, targetRow, ['SOURCE_TYPE'], item.source_type);
  setByHeader_(sheet, headers, targetRow, ['SOURCE_NAME'], item.source_name);
  setByHeader_(sheet, headers, targetRow, ['SOURCE_ID'], item.source_id);
  setByHeader_(sheet, headers, targetRow, ['CONFIDENCE_SCORE'], item.confidence_score);
  setByHeader_(sheet, headers, targetRow, ['STATUS'], item.status || 'approved');
  setByHeader_(sheet, headers, targetRow, ['VERSION'], item.version || 1);
  setByHeader_(sheet, headers, targetRow, ['UPDATED_AT'], new Date());
  setByHeader_(sheet, headers, targetRow, ['UPDATED_BY'], item.updated_by || 'app');
  setByHeader_(sheet, headers, targetRow, ['RAW_SUMMARY'], item.raw_summary);
  setByHeader_(sheet, headers, targetRow, ['RECORD_ID'], recordId);

  return { record_id: recordId, row_number: targetRow };
}

function deleteMasterContent_(payload) {
  const sheet = getMasterSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  const recordId = String(payload.record_id || '').trim();
  const rowNumber = Number(payload.row_number || 0);
  let targetRow = -1;

  if (recordId) {
    const recordCol = findHeaderIndex_(headers, ['RECORD_ID', 'record_id']);
    if (recordCol >= 0) {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][recordCol] || '').trim() === recordId) {
          targetRow = i + 1;
          break;
        }
      }
    }
  }

  if (targetRow < 0 && rowNumber >= 2) targetRow = rowNumber;
  if (targetRow < 2) throw new Error('Không tìm thấy dòng cần xóa');

  sheet.deleteRow(targetRow);
  return { deleted_row: targetRow, record_id: recordId };
}
