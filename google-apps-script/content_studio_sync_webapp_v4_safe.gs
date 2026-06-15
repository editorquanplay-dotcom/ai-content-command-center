/**
 * Content Studio Sync WebApp v2
 *
 * Actions:
 * - upsert_content_post
 * - list_content_posts
 * - reschedule_content_post
 * - list_channels
 */

const CONTENT_WEBAPP_SECRET = "content_secret_1996";
const CONTENT_TIMEZONE = "Asia/Ho_Chi_Minh";

const CHANNEL_HEADERS = [
  'post_id',
  'page',
  'id',
  'nền tảng',
  'lịch_đăng',
  'time_post',
  'status',
  'định_dạng',
  'updated_at',
  'status_fb',
  'status_tiktok',
  'status_ytb',
  'result_link',
  'message_log',
  'media_link',
  'hook',
  'cta',
  'hashtags',
  'source'
];

const HEADER_SYNONYMS = {
  post_id: ['post_id', 'post id', 'id bài'],
  page: ['page', 'kênh', 'kenh', 'channel_name', 'channel'],
  id: ['id', 'page_id', 'channel_id'],
  'nền tảng': ['nền tảng', 'nen tang', 'platform'],
  'lịch_đăng': ['lịch_đăng', 'lich_dang', 'schedule_date', 'date', 'ngày đăng'],
  time_post: ['time_post', 'time', 'giờ đăng', 'gio dang'],
  status: ['status', 'trạng thái', 'trang thai'],
  'định_dạng': ['định_dạng', 'dinh_dang', 'format'],
  updated_at: ['updated_at', 'updated at', 'last_update'],
  status_fb: ['status_fb', 'status facebook'],
  status_tiktok: ['status_tiktok', 'status tiktok'],
  status_ytb: ['status_ytb', 'status youtube'],
  result_link: ['result_link', 'result link', 'link xem', 'publish_link'],
  message_log: ['message_log', 'content', 'nội dung', 'noi dung', 'caption'],
  media_link: ['media_link', 'media', 'link media', 'media url'],
  hook: ['hook'],
  cta: ['cta'],
  hashtags: ['hashtags', 'hashtag'],
  source: ['source', 'nguồn', 'nguon']
};

const CHANNEL_CONFIG_SHEETS = [
  'Kênh đăng',
  'Channel Settings',
  'Channels',
  'Cài đặt kênh',
  'Settings',
  'Config'
];

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    authorize_(body, e);

    const action = String(body.action || '').trim();

    if (action === 'upsert_content_post') return json_(upsertContentPost_(body.item || body));
    if (action === 'list_content_posts') return json_(listContentPosts_());
    if (action === 'reschedule_content_post') return json_(rescheduleContentPost_(body));
    if (action === 'list_channels') return json_(listChannels_());

    return json_({ ok: false, message: 'Unsupported action: ' + action });
  } catch (err) {
    return json_({ ok: false, message: String(err && err.message ? err.message : err) });
  }
}

function authorize_(body, e) {
  const bodySecret = body && body.secret;
  const headerSecret = e && e.parameter && e.parameter.secret;
  const provided = String(bodySecret || headerSecret || '').trim();

  if (CONTENT_WEBAPP_SECRET && provided !== CONTENT_WEBAPP_SECRET) {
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

function normalizeTime24_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'HH:mm');
  }

  const raw = String(value || '').trim();

  const iso = raw.match(/T(\d{2}):(\d{2})/);
  if (iso) return iso[1] + ':' + iso[2];

  const match = raw.match(/(\d{1,2})[:hH](\d{1,2})/);
  if (match) {
    const h = Math.min(23, Math.max(0, Number(match[1])));
    const m = Math.min(59, Math.max(0, Number(match[2])));
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  const hourOnly = raw.match(/^(\d{1,2})$/);
  if (hourOnly) {
    const h = Math.min(23, Math.max(0, Number(hourOnly[1])));
    return String(h).padStart(2, '0') + ':00';
  }

  return '09:00';
}

function normalizeDateValue_(value) {
  if (value instanceof Date) return value;

  const raw = String(value || '').trim();

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const vn = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (vn) return new Date(Number(vn[3]), Number(vn[2]) - 1, Number(vn[1]));

  return '';
}

function formatDateIso_(value) {
  if (!value) return '';

  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }

  const date = normalizeDateValue_(value);
  if (date instanceof Date) return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');

  return String(value || '').slice(0, 10);
}


function formatScheduleDateForSheet_(value) {
  if (!value) return '';

  if (value instanceof Date) {
    return Utilities.formatDate(value, CONTENT_TIMEZONE, 'dd/MM/yyyy');
  }

  const raw = String(value || '').trim();
  if (!raw) return '';

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];

  const vn = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (vn) return String(vn[1]).padStart(2, '0') + '/' + String(vn[2]).padStart(2, '0') + '/' + vn[3];

  const date = normalizeDateValue_(raw);
  if (date instanceof Date) return Utilities.formatDate(date, CONTENT_TIMEZONE, 'dd/MM/yyyy');

  return raw;
}


function formatDateTimeLocal_(value) {
  if (!value) return Utilities.formatDate(new Date(), CONTENT_TIMEZONE, 'dd/MM/yyyy HH:mm:ss');

  if (value instanceof Date) {
    return Utilities.formatDate(value, CONTENT_TIMEZONE, 'dd/MM/yyyy HH:mm:ss');
  }

  const raw = String(value || '').trim();

  if (!raw) return Utilities.formatDate(new Date(), CONTENT_TIMEZONE, 'dd/MM/yyyy HH:mm:ss');

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, CONTENT_TIMEZONE, 'dd/MM/yyyy HH:mm:ss');
  }

  return raw;
}

function setCellByHeader_(sheet, rowNumber, colNumber, header, rawValue) {
  const cell = sheet.getRange(rowNumber, colNumber);

  if (header === 'time_post') {
    cell.setNumberFormat('@');
    cell.setValue(normalizeTime24_(rawValue));
    return;
  }

  if (header === 'lịch_đăng') {
    cell.setNumberFormat('@');
    cell.setValue(formatScheduleDateForSheet_(rawValue));
    return;
  }

  if (header === 'updated_at') {
    cell.setNumberFormat('@');
    cell.setValue(formatDateTimeLocal_(rawValue || new Date()));
    return;
  }

  cell.setValue(rawValue || '');
}

function setRowValues_(sheet, rowNumber, item) {
  const headers = ensureHeaders_(sheet);

  headers.forEach(function(header, index) {
    let value = getValue_(item, header);

    if (header === 'updated_at') value = item.updated_at || new Date();
    if (header === 'message_log' && !value) value = item.content || '';
    if (header === 'page' && !value) value = item.channel_name || item.sheet_name || '';
    if (header === 'lịch_đăng' && !value) value = item.schedule_date || '';
    if (header === 'định_dạng' && !value) value = item.format || '';
    if (header === 'time_post') value = normalizeTime24_(value || item.time_post);

    setCellByHeader_(sheet, rowNumber, index + 1, header, value);
  });
}

function findRowByPostId_(sheet, postId) {
  const headers = ensureHeaders_(sheet);
  const postIdIndex = findHeaderIndex_(headers, 'post_id');

  if (postIdIndex < 0 || sheet.getLastRow() < 2) return -1;

  const values = sheet.getRange(2, postIdIndex + 1, sheet.getLastRow() - 1, 1).getValues();

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(postId).trim()) return i + 2;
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

  if (!item.post_id) item.post_id = generatePostId_(sheet, channelName);

  item.updated_at = formatDateTimeLocal_(item.updated_at || new Date());
  item.time_post = normalizeTime24_(item.time_post);

  let rowNumber = findRowByPostId_(sheet, item.post_id);
  if (rowNumber < 0) rowNumber = sheet.getLastRow() + 1;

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
  if (rowNumber < 0) rowNumber = sheet.getLastRow() + 1;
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
      obj.schedule_date = formatDateIso_(obj['lịch_đăng'] || obj.schedule_date);
      obj.time_post = normalizeTime24_(obj.time_post);
      obj.format = obj['định_dạng'] || obj.format;
      obj.content = obj.message_log || obj.content;
      obj.updated_at = formatDateTimeLocal_(obj.updated_at);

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
  const timePost = normalizeTime24_(body.time_post || '09:00');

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

      if (dateIndex >= 0) setCellByHeader_(sheet, rowNumber, dateIndex + 1, 'lịch_đăng', scheduleDate);
      if (timeIndex >= 0) setCellByHeader_(sheet, rowNumber, timeIndex + 1, 'time_post', timePost);
      if (updatedAtIndex >= 0) setCellByHeader_(sheet, rowNumber, updatedAtIndex + 1, 'updated_at', formatDateTimeLocal_(new Date()));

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

function listChannels_() {
  const ss = getSs_();
  let channels = [];

  CHANNEL_CONFIG_SHEETS.forEach(function(sheetName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return;

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    const pageIndex = findAnyHeader_(headers, ['page', 'channel_name', 'kênh', 'kenh', 'tên kênh', 'ten kenh', 'tên page', 'name']);
    const platformIndex = findAnyHeader_(headers, ['nền tảng', 'nen tang', 'platform', 'loại kênh', 'loai kenh']);
    const activeIndex = findAnyHeader_(headers, ['active', 'kích hoạt', 'kich hoat', 'status', 'trạng thái', 'trang thai']);
    const idIndex = findAnyHeader_(headers, ['id', 'page_id', 'channel_id', 'page id', 'channel id', 'facebook_page_id']);
    const tokenIndex = findAnyHeader_(headers, ['token', 'access_token', 'page_token', 'page token', 'long_lived_token', 'refresh_token', 'credential', 'credentials']);
    const sheetIndex = findAnyHeader_(headers, ['sheet', 'sheet_name', 'tên sheet', 'ten sheet', 'tab']);

    if (pageIndex < 0) return;

    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();

    rows.forEach(function(row) {
      const name = String(row[pageIndex] || '').trim();
      if (!name || isGroupChannelLabel_(name)) return;

      const activeValue = activeIndex >= 0 ? normalizeText_(row[activeIndex]) : 'true';
      const active = !['false', '0', 'no', 'khong', 'inactive', 'off', 'ngung'].includes(activeValue);
      if (!active) return;

      const id = idIndex >= 0 ? String(row[idIndex] || '').trim() : '';
      const token = tokenIndex >= 0 ? String(row[tokenIndex] || '').trim() : '';
      const platform = platformIndex >= 0 ? String(row[platformIndex] || '').trim() : '';
      const sheetNameValue = sheetIndex >= 0 ? String(row[sheetIndex] || '').trim() : name;
      const missingFields = [];
      if (!id) missingFields.push('id');
      if (!token) missingFields.push('token');

      channels.push({
        channel_name: name,
        page: name,
        platform: platform,
        group: guessGroup_(platform || name),
        active: true,
        id: id,
        channel_id: id,
        page_id: id,
        sheet_name: sheetNameValue || name,
        has_id: Boolean(id),
        has_token: Boolean(token),
        token_status: token ? 'provided' : 'missing',
        token_masked: maskToken_(token),
        missing_fields: missingFields,
        needs_update: missingFields.length > 0
      });
    });
  });

  if (channels.length === 0) {
    channels = inferChannelsFromSheets_();
  }

  const seen = {};
  channels = channels.filter(function(channel) {
    const key = normalizeText_(channel.channel_name || '');
    if (!key || seen[key] || channel.active === false || isGroupChannelLabel_(channel.channel_name)) return false;
    seen[key] = true;
    return true;
  });

  return { ok: true, channels: channels };
}

function findAnyHeader_(headers, names) {
  const normalized = headers.map(normalizeText_);

  for (let i = 0; i < names.length; i++) {
    const idx = normalized.indexOf(normalizeText_(names[i]));
    if (idx >= 0) return idx;
  }

  return -1;
}

function normalizeText_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isGroupChannelLabel_(value) {
  const key = normalizeText_(value);
  const groupLabels = {
    facebook_ca_nhan: true,
    facebook_ca_nhan_xay_trust_1_1: true,
    fanpage: true,
    facebook_fanpage: true,
    facebook_page: true,
    facebook: true,
    kenh_dang: true,
    tiktok: true,
    tiktok_reels: true,
    reel: true,
    reels: true,
    short: true,
    shorts: true,
    youtube: true,
    linkedin: true,
    google_sheet: true,
    nhom_facebook_ca_nhan: true,
    nhom_7_trang_fanpage: true,
    nhom_tiktok_reels: true,
    nhom_youtube: true
  };
  if (groupLabels[key]) return true;
  return key.indexOf('nhom_') === 0;
}

function maskToken_(token) {
  const value = String(token || '').trim();
  if (!value) return '';
  if (value.length <= 12) return '********';
  return value.slice(0, 6) + '...' + value.slice(-4);
}

function guessGroup_(value) {
  const text = String(value || '').toLowerCase();

  if (text.indexOf('tiktok') >= 0 || text.indexOf('reel') >= 0 || text.indexOf('short') >= 0) return 'TikTok / Reels';
  if (text.indexOf('youtube') >= 0 || text.indexOf('ytb') >= 0) return 'YouTube';
  if (text.indexOf('cá nhân') >= 0 || text.indexOf('ca nhan') >= 0 || text.indexOf('profile') >= 0) return 'Facebook cá nhân';
  if (text.indexOf('facebook') >= 0 || text.indexOf('fanpage') >= 0 || text.indexOf('page') >= 0) return 'Fanpage';

  return 'Kênh đăng';
}

function inferChannelsFromSheets_() {
  const excluded = {
    'dashboard': true,
    'calendar page': true,
    'master content': true,
    'kênh đăng': true,
    'channel settings': true,
    'settings': true,
    'config': true
  };

  return getSs_().getSheets()
    .map(function(sheet) { return sheet.getName(); })
    .filter(function(name) { return !excluded[String(name).trim().toLowerCase()]; })
    .map(function(name) {
      return {
        channel_name: name,
        page: name,
        platform: '',
        group: guessGroup_(name),
        active: true
      };
    });
}
