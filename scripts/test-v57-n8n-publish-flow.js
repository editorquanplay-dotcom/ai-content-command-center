const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const auto = JSON.parse(fs.readFileSync(path.join(root, 'workflows/n8n/ai-content-auto-publish-dynamic-token-v57.json'), 'utf8'));
const cron = JSON.parse(fs.readFileSync(path.join(root, 'workflows/n8n/ai-content-scheduled-cron-v57.json'), 'utf8'));

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function names(workflow) {
  return workflow.nodes.map((n) => n.name);
}

assert(auto.name.includes('Dynamic Token V57'), 'Auto publish workflow name mismatch');
assert(names(auto).includes('Normalize Publish Payload'), 'Missing normalize node');
assert(names(auto).includes('Facebook Page HTTP Publish'), 'Missing Facebook HTTP node');
assert(names(auto).includes('TikTok HTTP Publish'), 'Missing TikTok HTTP node');
assert(names(auto).includes('YouTube Upload Init'), 'Missing YouTube init node');
assert(names(auto).includes('LinkedIn HTTP Share'), 'Missing LinkedIn HTTP node');
assert(!JSON.stringify(auto).includes('REPLACE_WITH_CREDENTIAL_ID'), 'Workflow still depends on static credential placeholder');
assert(JSON.stringify(auto).includes('$json.token'), 'Workflow must use token from payload');
assert(JSON.stringify(auto).includes('channel_id'), 'Workflow must use channel_id from payload');

assert(cron.name.includes('Scheduled Auto Post Cron V57'), 'Cron workflow name mismatch');
assert(names(cron).includes('Fetch Due Posts From App'), 'Missing Fetch Due Posts node');
assert(names(cron).includes('Publish Each Via App'), 'Missing Publish Each node');
assert(JSON.stringify(cron).includes('/api/publish/scheduled'), 'Cron does not call /api/publish/scheduled');
assert(JSON.stringify(cron).includes('/api/publish'), 'Cron does not call /api/publish');

const src = fs.readFileSync(path.join(root, 'src/lib/publish-automation.ts'), 'utf8');
assert(src.includes('getDuePublishItems'), 'Missing getDuePublishItems helper');
assert(src.includes('buildVietnamScheduledAt'), 'Missing VN schedule parser');
assert(src.includes('markPublishDone'), 'Missing markPublishDone');

const scheduledRoute = fs.readFileSync(path.join(root, 'src/app/api/publish/scheduled/route.ts'), 'utf8');
assert(scheduledRoute.includes('x-app-secret'), 'Scheduled route must check x-app-secret');

const publishRoute = fs.readFileSync(path.join(root, 'src/app/api/publish/route.ts'), 'utf8');
assert(publishRoute.includes('callN8nPublishWebhook'), 'Publish route must call n8n publish webhook');
assert(publishRoute.includes('markPublishing'), 'Publish route must mark Publishing first');
assert(publishRoute.includes('markPublishDone'), 'Publish route must mark Posted on success');
assert(publishRoute.includes('markPublishFailed'), 'Publish route must mark Failed on error');

const gs = fs.readFileSync(path.join(root, 'google-apps-script/content_studio_sync_webapp_v57_publish_automation.gs'), 'utf8');
assert(gs.includes('update_publish_result'), 'Apps Script must support update_publish_result');

console.log('PASS V5.7: n8n dynamic-token publish workflows, app APIs, and sheet status sync are wired.');
