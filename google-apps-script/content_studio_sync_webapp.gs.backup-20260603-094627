/**
 * Content Studio Sync WebApp
 *
 * Actions:
 * - upsert_content_post
 * - list_content_posts
 * - reschedule_content_post
 *
 * Deploy:
 * 1. Extensions > Apps Script
 * 2. Paste this file
 * 3. Set CONTENT_WEBAPP_SECRET
 * 4. Deploy > Web app > Anyone with the link
 */

const CONTENT_WEBAPP_SECRET = 'CHANGE_ME_SECRET';

const CHANNEL_HEADERS = [
  'post_id',
  'page',
  'nền tảng',
  'lịch_đăng',
  'time_post',
  'status',
  'định_dạng',
  'updated_at',
  'status_fb',
  'result_link',
  'message_log',
  'media_link',
  'hook',
  'cta',
  'hashtags',
  'source'
];

const HEADER_SYNONYMS = {
  post_id: ['post_id', 'post id', 'id'],
  page: ['page', 'kênh', 'kenh', 'channel_name', 'channel'],
  'nền tảng': ['nền tảng', 'nen tang', 'platform'],
  'lịch_đăng': ['lịch_đăng', 'lich_dang', 'schedule_date', 'date', 'ngày đăng'],
  time_post: ['time_post', 'time', 'giờ đăng', 'gio dang'],
  status: ['status', 'trạng thái', 'trang thai'],
  'định_dạng': ['định_dạng', 'dinh_dang', 'format'],
  updated_at: ['updated_at', 'updated at', 'last_update'],
  status_fb: ['status_fb', 'status facebook'],
  result_link: ['result_link', 'result link', 'link xem', 'publish_link'],
  message_log: ['message_log', 'content', 'nội dung', 'noi dung', 'caption'],
  media_link: ['media_link', 'media', 'link media', 'media url'],
  hook: ['hook'],
  cta: ['cta'],
  hashtags: ['hashtags', 'hashtag'],
  source: ['source', 'nguồn', 'nguon']
};

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    authorize_(body, e);

    const action = String(body.action || '').trim();

    if (action === 'upsert_content_post') {
      return json_(upsertContentPost_(body.item || body));
    }

    if (action === 'list_content_posts') {
      return json_(listContentPosts_());
    }

    if (action === 'reschedule_content_post') {
      return json_(rescheduleContentPost_(body));
    }

    return json_({ ok: false, message: 'Unsupported action: ' + action });
  } catch (err) {
    return json_({ ok: false, message: String(err && err.message ? err.message : err) });
  }
}

function authorize_(body, e) {
  const headerSecret = e && e.parameter && e.parameter.secret;
  const bodySecret = body && body.secret;
  const provided = String(bodySecret || headerSecret || '').trim();

  if (CONTENT_WEBAPP_SECRET && CONTENT_WEBAPP_SECRET !== 'CHANGE_ME_SECRET' && provided !== CONTENT_WEBAPP_SECRET) {
    throw new Error('Unauthorized');
  }
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSs_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function normalizeName_(name) {
  return String(name || '')
    .trim()
    .replace(/[\\\/\?\*\[\]\:]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 90);
}

function getOrCreateSheet_(name) {
  const ss = getSs_();
  const sheetName = normalizeName_(name || 'Calendar page');
  let sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, CHANNEL_HEADERS.length).setValues([CHANNEL_HEADERS]);
    sheet.setFrozenRows(1);
  }

  ensureHeaders_(sheet);
  return sheet;
}

function ensureHeaders_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const values = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  let headers = values.filter(Boolean);

  if (headers.length === 0) {
    headers = CHANNEL_HEADERS.slice();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return headers;
  }

  CHANNEL_HEADERS.forEach(function(header) {
    if (findHeaderIndex_(headers, header) === -1) {
      headers.push(header);
      sheet.getRange(1, headers.length).setValue(header);
    }
  });

  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
}

function findHeaderIndex_(headers, target) {
  const synonyms = HEADER_SYNONYMS[target] || [target];
  const lowerHeaders = headers.map(function(h) { return String(h || '').trim().toLowerCase(); });

  for (let i = 0; i < synonyms.length; i++) {
    const idx = lowerHeaders.indexOf(String(synonyms[i]).trim().toLowerCase());
    if (idx >= 0) return idx;
  }

  return -1;
}

function getValue_(item, header) {
  const synonyms = HEADER_SYNONYMS[header] || [header];

  for (let i = 0; i < synonyms.length; i++) {
    const key = synonyms[i];
    if (item[key] !== undefined && item[key] !== null) return item[key];
  }

  return '';
}

function setRowValues_(sheet, rowNumber, item) {
  const headers = ensureHeaders_(sheet);
  const row = headers.map(function(header) {
    const value = getValue_(item, header);

    if (header === 'updated_at') return item.updated_at || new Date();
    if (header === 'message_log' && !value) return item.content || '';
    if (header === 'page' && !value) return item.channel_name || item.sheet_name || '';
    if (header === 'lịch_đăng' && !value) return item.schedule_date || '';
    if (header === 'định_dạng' && !value) return item.format || '';

    return value;
  });

  sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
}

function findRowByPostId_(sheet, postId) {
  const headers = ensureHeaders_(sheet);
  const postIdIndex = findHeaderIndex_(headers, 'post_id');

  if (postIdIndex < 0 || sheet.getLastRow() < 2) return -1;

  const values = sheet.getRange(2, postIdIndex + 1, sheet.getLastRow() - 1, 1).getValues();

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(postId).trim()) {
      return i + 2;
    }
  }

  return -1;
}

function makePrefix_(channelName) {
  const clean = String(channelName || 'CNT')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = clean.split(' ').filter(Boolean).slice(0, 4);
  const prefix = words.map(function(w) { return w[0]; }).join('').toUpperCase();

  return (prefix || 'CNT').slice(0, 5);
}

function generatePostId_(sheet, channelName) {
  const tz = Session.getScriptTimeZone();
  const datePart = Utilities.formatDate(new Date(), tz, 'MMdd');
  const prefix = makePrefix_(channelName);
  const headers = ensureHeaders_(sheet);
  const postIdIndex = findHeaderIndex_(headers, 'post_id');
  let count = 1;

  if (postIdIndex >= 0 && sheet.getLastRow() >= 2) {
    const values = sheet.getRange(2, postIdIndex + 1, sheet.getLastRow() - 1, 1).getValues().flat();
    count = values.filter(function(v) { return String(v).indexOf(prefix + '-' + datePart) === 0; }).length + 1;
  }

  return prefix + '-' + datePart + '-' + String(count).padStart(2, '0');
}

function upsertContentPost_(item) {
  const channelName = item.channel_name || item.page || item.sheet_name || 'Content';
  const sheet = getOrCreateSheet_(item.sheet_name || channelName);

  if (!item.post_id) {
    item.post_id = generatePostId_(sheet, channelName);
  }

  item.updated_at = item.updated_at || new Date();

  let rowNumber = findRowByPostId_(sheet, item.post_id);

  if (rowNumber < 0) {
    rowNumber = sheet.getLastRow() + 1;
  }

  setRowValues_(sheet, rowNumber, item);
  upsertCalendarPage_(item);

  return {
    ok: true,
    action: 'upsert_content_post',
    post_id: item.post_id,
    sheet_name: sheet.getName(),
    row_number: rowNumber,
    item: item
  };
}

function upsertCalendarPage_(item) {
  const sheet = getOrCreateSheet_('Calendar page');
  let rowNumber = findRowByPostId_(sheet, item.post_id);

  if (rowNumber < 0) {
    rowNumber = sheet.getLastRow() + 1;
  }

  setRowValues_(sheet, rowNumber, item);
}

function listContentPosts_() {
  const ss = getSs_();
  const calendar = ss.getSheetByName('Calendar page');

  if (!calendar || calendar.getLastRow() < 2) {
    return { ok: true, items: [] };
  }

  const headers = ensureHeaders_(calendar);
  const values = calendar.getRange(2, 1, calendar.getLastRow() - 1, calendar.getLastColumn()).getValues();

  const items = values
    .map(function(row) {
      const obj = {};
      headers.forEach(function(header, index) {
        obj[header] = row[index];
      });

      obj.channel_name = obj.page || obj.channel_name;
      obj.schedule_date = obj['lịch_đăng'] || obj.schedule_date;
      obj.format = obj['định_dạng'] || obj.format;
      obj.content = obj.message_log || obj.content;

      return obj;
    })
    .filter(function(item) {
      return item.post_id;
    });

  return { ok: true, items: items };
}

function rescheduleContentPost_(body) {
  const postId = body.post_id;
  const scheduleDate = body.schedule_date;
  const timePost = body.time_post || '09:00';

  if (!postId) throw new Error('Missing post_id');
  if (!scheduleDate) throw new Error('Missing schedule_date');

  const ss = getSs_();
  const sheets = ss.getSheets();
  let updated = [];

  sheets.forEach(function(sheet) {
    const rowNumber = findRowByPostId_(sheet, postId);

    if (rowNumber > 0) {
      const headers = ensureHeaders_(sheet);
      const dateIndex = findHeaderIndex_(headers, 'lịch_đăng');
      const timeIndex = findHeaderIndex_(headers, 'time_post');
      const updatedAtIndex = findHeaderIndex_(headers, 'updated_at');

      if (dateIndex >= 0) sheet.getRange(rowNumber, dateIndex + 1).setValue(scheduleDate);
      if (timeIndex >= 0) sheet.getRange(rowNumber, timeIndex + 1).setValue(timePost);
      if (updatedAtIndex >= 0) sheet.getRange(rowNumber, updatedAtIndex + 1).setValue(new Date());

      updated.push({ sheet: sheet.getName(), row: rowNumber });
    }
  });

  return {
    ok: true,
    action: 'reschedule_content_post',
    post_id: postId,
    schedule_date: scheduleDate,
    time_post: timePost,
    updated: updated
  };
}
