/**
 * Google Apps Script - Channel Management for AI Content Command Center
 *
 * HUONG DAN DEPLOY:
 * 1. Vao Google Apps Script: https://script.google.com
 * 2. Tao project moi: "Channel Management"
 * 3. Copy toan bo code nay vao Code.gs
 * 4. Sua 2 dong SHEET_ID va SHEET_NAME ben duoi cho dung
 * 5. Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Copy URL deploy, dan vao .env:
 *    CHANNEL_MGMT_WEBAPP_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
 * 7. Restart app: npm run dev
 */

// ============ CAU HINH ============
var SHEET_ID = "12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"; // CONTENT_SHEET_ID
var SHEET_NAME = "Quản lý Page"; // CHANNEL_SETTINGS_SHEET_NAME
var SECRET = "content_secret_1996"; // CONTENT_WEBAPP_SECRET
// ==================================

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);

    // Xac thuc (optional)
    if (SECRET && data.secret && data.secret !== SECRET) {
      return jsonResponse({ ok: false, error: "Invalid secret" });
    }

    var action = (data.action || "").toLowerCase().trim();

    switch (action) {
      case "delete_channel":
        return deleteChannel(data);
      case "update_channel":
        return updateChannel(data);
      case "add_channel":
        return addChannel(data);
      case "list_channels":
        return listChannels();
      case "set_active":
        return setChannelActive(data);
      default:
        return jsonResponse({ ok: false, error: "Unknown action: " + action, supported: ["delete_channel", "update_channel", "add_channel", "list_channels", "set_active"] });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doGet(e) {
  return listChannels();
}

/**
 * Xoa kenh: Tim row co ten kenh trung khop, set active=FALSE
 */
function deleteChannel(data) {
  var channelName = (data.channel_name || data.name || "").trim();
  if (!channelName) {
    return jsonResponse({ ok: false, error: "Missing channel_name" });
  }

  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    return jsonResponse({ ok: false, error: "Sheet not found: " + SHEET_NAME });
  }

  var dataRange = sheet.getDataRange();
  var values = dataRange.getValues();
  var headers = values[0].map(function(h) { return h.toString().trim().toLowerCase(); });

  // Tim cot "ten kenh" / "channel_name" / "name"
  var nameColIndex = findColumnIndex(headers, ["tên kênh", "ten kenh", "channel_name", "name", "page", "tên page"]);
  // Tim cot "active"
  var activeColIndex = findColumnIndex(headers, ["active", "trạng thái", "trang thai", "status"]);

  if (nameColIndex === -1) {
    return jsonResponse({ ok: false, error: "Cannot find channel name column. Headers: " + headers.join(", ") });
  }

  var found = false;
  var matchedRow = -1;
  var normalizedTarget = normalizeText(channelName);

  for (var i = 1; i < values.length; i++) {
    var cellName = normalizeText(values[i][nameColIndex]);
    if (cellName === normalizedTarget) {
      matchedRow = i + 1; // 1-indexed

      if (activeColIndex !== -1) {
        // Co cot active -> set FALSE
        sheet.getRange(matchedRow, activeColIndex + 1).setValue("FALSE");
        found = true;
      } else {
        // Khong co cot active -> xoa row luon
        sheet.deleteRow(matchedRow);
        found = true;
      }
      break;
    }
  }

  if (!found) {
    // Thu tim gan dung (contains)
    for (var i = 1; i < values.length; i++) {
      var cellName = normalizeText(values[i][nameColIndex]);
      if (cellName.indexOf(normalizedTarget) !== -1 || normalizedTarget.indexOf(cellName) !== -1) {
        matchedRow = i + 1;
        if (activeColIndex !== -1) {
          sheet.getRange(matchedRow, activeColIndex + 1).setValue("FALSE");
        } else {
          sheet.deleteRow(matchedRow);
        }
        found = true;
        break;
      }
    }
  }

  return jsonResponse({
    ok: found,
    action: "delete_channel",
    channel_name: channelName,
    matched_row: matchedRow,
    method: activeColIndex !== -1 ? "set_active_false" : "delete_row",
    message: found ? "Da xoa kenh: " + channelName : "Khong tim thay kenh: " + channelName
  });
}

/**
 * Set active cho kenh
 */
function setChannelActive(data) {
  var channelName = (data.channel_name || "").trim();
  var activeValue = data.active !== undefined ? String(data.active) : "TRUE";

  if (!channelName) {
    return jsonResponse({ ok: false, error: "Missing channel_name" });
  }

  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) return jsonResponse({ ok: false, error: "Sheet not found" });

  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function(h) { return h.toString().trim().toLowerCase(); });

  var nameColIndex = findColumnIndex(headers, ["tên kênh", "ten kenh", "channel_name", "name", "page"]);
  var activeColIndex = findColumnIndex(headers, ["active", "trạng thái", "trang thai", "status"]);

  if (nameColIndex === -1) return jsonResponse({ ok: false, error: "Name column not found" });

  // Neu chua co cot active, tao moi
  if (activeColIndex === -1) {
    activeColIndex = headers.length;
    sheet.getRange(1, activeColIndex + 1).setValue("active");
  }

  var normalizedTarget = normalizeText(channelName);
  for (var i = 1; i < values.length; i++) {
    if (normalizeText(values[i][nameColIndex]) === normalizedTarget) {
      sheet.getRange(i + 1, activeColIndex + 1).setValue(activeValue);
      return jsonResponse({ ok: true, channel_name: channelName, active: activeValue, row: i + 1 });
    }
  }

  return jsonResponse({ ok: false, error: "Channel not found: " + channelName });
}

/**
 * Them kenh moi
 */
function addChannel(data) {
  var channelName = (data.channel_name || "").trim();
  if (!channelName) return jsonResponse({ ok: false, error: "Missing channel_name" });

  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) return jsonResponse({ ok: false, error: "Sheet not found" });

  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function(h) { return h.toString().trim().toLowerCase(); });

  var nameColIndex = findColumnIndex(headers, ["tên kênh", "ten kenh", "channel_name", "name", "page"]);
  var platformColIndex = findColumnIndex(headers, ["nền tảng", "nen tang", "platform", "loại kênh", "type"]);
  var idColIndex = findColumnIndex(headers, ["id", "page id", "page_id", "channel_id"]);
  var tokenColIndex = findColumnIndex(headers, ["token", "access_token", "page_token"]);
  var activeColIndex = findColumnIndex(headers, ["active", "trạng thái", "status"]);

  if (nameColIndex === -1) return jsonResponse({ ok: false, error: "Name column not found" });

  var newRow = new Array(headers.length).fill("");
  newRow[nameColIndex] = channelName;
  if (platformColIndex !== -1) newRow[platformColIndex] = data.platform || "";
  if (idColIndex !== -1) newRow[idColIndex] = data.channel_id || data.page_id || "";
  if (tokenColIndex !== -1) newRow[tokenColIndex] = data.token || data.access_token || "";
  if (activeColIndex !== -1) newRow[activeColIndex] = "TRUE";

  sheet.appendRow(newRow);

  return jsonResponse({ ok: true, action: "add_channel", channel_name: channelName, row: sheet.getLastRow() });
}

/**
 * Cap nhat kenh
 */
function updateChannel(data) {
  var channelName = (data.channel_name || "").trim();
  if (!channelName) return jsonResponse({ ok: false, error: "Missing channel_name" });

  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) return jsonResponse({ ok: false, error: "Sheet not found" });

  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function(h) { return h.toString().trim().toLowerCase(); });

  var nameColIndex = findColumnIndex(headers, ["tên kênh", "ten kenh", "channel_name", "name", "page"]);
  var platformColIndex = findColumnIndex(headers, ["nền tảng", "nen tang", "platform", "type"]);
  var idColIndex = findColumnIndex(headers, ["id", "page id", "page_id", "channel_id"]);
  var tokenColIndex = findColumnIndex(headers, ["token", "access_token", "page_token"]);
  var activeColIndex = findColumnIndex(headers, ["active", "trạng thái", "status"]);

  if (nameColIndex === -1) return jsonResponse({ ok: false, error: "Name column not found" });

  var normalizedTarget = normalizeText(channelName);
  for (var i = 1; i < values.length; i++) {
    if (normalizeText(values[i][nameColIndex]) === normalizedTarget) {
      var rowNum = i + 1;
      if (data.platform && platformColIndex !== -1) sheet.getRange(rowNum, platformColIndex + 1).setValue(data.platform);
      if ((data.channel_id || data.page_id) && idColIndex !== -1) sheet.getRange(rowNum, idColIndex + 1).setValue(data.channel_id || data.page_id);
      if ((data.token || data.access_token) && tokenColIndex !== -1) sheet.getRange(rowNum, tokenColIndex + 1).setValue(data.token || data.access_token);
      if (data.active !== undefined && activeColIndex !== -1) sheet.getRange(rowNum, activeColIndex + 1).setValue(String(data.active));

      return jsonResponse({ ok: true, action: "update_channel", channel_name: channelName, row: rowNum });
    }
  }

  return jsonResponse({ ok: false, error: "Channel not found: " + channelName });
}

/**
 * Liet ke tat ca kenh
 */
function listChannels() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) return jsonResponse({ ok: false, error: "Sheet not found" });

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return jsonResponse({ ok: true, channels: [], total: 0 });

  var headers = values[0].map(function(h) { return h.toString().trim(); });
  var channels = [];

  for (var i = 1; i < values.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) {
      if (headers[j]) row[headers[j]] = values[i][j];
    }
    channels.push(row);
  }

  return jsonResponse({ ok: true, channels: channels, total: channels.length });
}

// ============ HELPER ============

function findColumnIndex(headers, possibleNames) {
  for (var n = 0; n < possibleNames.length; n++) {
    var target = normalizeText(possibleNames[n]);
    for (var h = 0; h < headers.length; h++) {
      if (normalizeText(headers[h]) === target) return h;
    }
  }
  return -1;
}

function normalizeText(text) {
  return String(text || "").trim().toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
