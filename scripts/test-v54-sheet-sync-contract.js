const fs = require('fs');
const assert = require('assert');

const sync = fs.readFileSync('src/lib/content-sheet-sync.ts', 'utf8');
const gs = fs.readFileSync('google-apps-script/content_studio_sync_webapp_v4_safe.gs', 'utf8');

for (const action of ['upsert_content_post', 'list_content_posts', 'reschedule_content_post', 'list_channels']) {
  assert(sync.includes(action) || action === 'list_channels', `Next sync thiếu action ${action}`);
  assert(gs.includes(action), `Apps Script thiếu action ${action}`);
}
for (const header of ['post_id', 'page', 'nền tảng', 'lịch_đăng', 'time_post', 'status', 'message_log', 'media_link']) {
  assert(gs.includes(`'${header}'`) || gs.includes(header), `Apps Script thiếu header ${header}`);
}
assert(sync.includes('lịch_đăng: normalized.schedule_date'), 'Payload Next phải map schedule_date sang lịch_đăng');
assert(sync.includes('message_log: normalized.content'), 'Payload Next phải map content sang message_log');
assert(gs.includes("formatScheduleDateForSheet_"), 'Apps Script phải format lịch_đăng trước khi ghi Sheet');
assert(gs.includes("dd/MM/yyyy"), 'Apps Script phải ghi ngày đăng dạng dd/MM/yyyy');

function formatScheduleDateForSheet(value) {
  const raw = String(value || '').trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return raw;
}
assert.strictEqual(formatScheduleDateForSheet('2026-06-03'), '03/06/2026');
console.log('PASS V5.4: contract đồng bộ Next API ↔ Apps Script ↔ Google Sheet hợp lệ.');
