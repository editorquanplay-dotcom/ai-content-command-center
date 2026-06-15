const fs = require('fs');
const path = require('path');

const root = process.cwd();
const requiredFiles = [
  'src/lib/ai-provider-registry.ts',
  'src/lib/ai-provider-runtime.ts',
  'src/lib/api-keys-sheet-sync.ts',
  'src/app/api/ai-keys/route.ts',
  'src/app/(workspace)/account/api-keys/page.tsx',
  'src/lib/master-content-openai-analyzer.ts',
  'google-apps-script/ai_api_keys_webapp_v55.gs',
  'prisma/migrations/20260603000000_ai_provider_v55/migration.sql',
];

for (const file of requiredFiles) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    console.error(`FAIL V5.5: missing ${file}`);
    process.exit(1);
  }
}

const schema = fs.readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
for (const field of ['providerType', 'baseUrl', 'defaultModel', 'models', 'syncToSheet']) {
  if (!schema.includes(field)) {
    console.error(`FAIL V5.5: schema missing ${field}`);
    process.exit(1);
  }
}

const apiRoute = fs.readFileSync(path.join(root, 'src/app/api/ai-keys/route.ts'), 'utf8');
const sheetSync = fs.readFileSync(path.join(root, 'src/lib/api-keys-sheet-sync.ts'), 'utf8');
for (const text of ['syncAiKeyToSheetBestEffort']) {
  if (!apiRoute.includes(text)) {
    console.error(`FAIL V5.5: API route missing ${text}`);
    process.exit(1);
  }
}
const registry = fs.readFileSync(path.join(root, 'src/lib/ai-provider-registry.ts'), 'utf8');
if (!registry.includes('openai_compatible')) {
  console.error('FAIL V5.5: registry missing openai_compatible');
  process.exit(1);
}
if (!sheetSync.includes('upsert_ai_api_key')) {
  console.error('FAIL V5.5: sheet sync missing upsert_ai_api_key');
  process.exit(1);
}

const masterAnalyzer = fs.readFileSync(path.join(root, 'src/lib/master-content-openai-analyzer.ts'), 'utf8');
for (const text of ['generateJsonWithConfiguredAi', 'nhiều bản nháp Master Content', 'weekdays']) {
  if (!masterAnalyzer.includes(text)) {
    console.error(`FAIL V5.5: master analyzer missing ${text}`);
    process.exit(1);
  }
}

const table = fs.readFileSync(path.join(root, 'src/components/master-content/MasterContentInlineTable.tsx'), 'utf8');
if (table.includes('>Nguồn<') || table.includes('getMasterSource')) {
  console.error('FAIL V5.5: Master Content table still shows source column');
  process.exit(1);
}

console.log('PASS V5.5: AI provider registry, API key sheet sync, Master Content multi-draft flow, and source-column removal are wired.');
