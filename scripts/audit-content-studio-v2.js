const fs = require("fs");
const path = require("path");

const required = [
  "src/app/(workspace)/content-studio/page.tsx",
  "src/app/(workspace)/calendar/page.tsx",
  "src/app/(workspace)/dashboard/page.tsx",
  "src/app/api/content-studio/manual/route.ts",
  "src/app/api/content-studio/update/route.ts",
  "src/app/api/content-studio/channels/route.ts",
  "src/app/api/content-studio/generate/route.ts",
  "src/components/content-studio/ContentStudioClient.tsx",
  "src/components/content-studio/CalendarBoard.tsx",
  "src/components/content-studio/ContentEditModal.tsx",
  "src/components/dashboard/DashboardOverview.tsx",
  "src/lib/content-studio-time.ts",
  "src/lib/content-channel-options.ts",
  "src/lib/content-sheet-sync.ts",
  "google-apps-script/content_studio_sync_webapp_v2.gs",
];

const missing = required.filter((file) => !fs.existsSync(path.join(process.cwd(), file)));

if (missing.length) {
  console.error("Missing files:");
  missing.forEach((file) => console.error(" - " + file));
  process.exit(1);
}

const workspacePages = [
  "src/app/(workspace)/content-studio/page.tsx",
  "src/app/(workspace)/calendar/page.tsx",
  "src/app/(workspace)/dashboard/page.tsx",
];

let failed = false;

for (const file of workspacePages) {
  const text = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  if (text.includes("UserWorkspaceShell") || text.includes("WorkspaceSidebar")) {
    console.error(`Workspace wrapper/sidebar found in ${file}. Page should be content-only.`);
    failed = true;
  }
}

const uiFiles = [
  "src/components/content-studio/ContentStudioClient.tsx",
  "src/components/content-studio/CalendarBoard.tsx",
  "src/components/dashboard/DashboardOverview.tsx",
];

for (const file of uiFiles) {
  const text = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  const forbidden = [
    "đồng bộ lên Sheet quản lý content",
    "file Sheet quản lý",
    "CONTENT_WEBAPP_URL",
  ];
  for (const phrase of forbidden) {
    if (text.includes(phrase)) {
      console.error(`Forbidden user-facing phrase found in ${file}: ${phrase}`);
      failed = true;
    }
  }
}

if (failed) process.exit(1);

console.log("OK: Content Studio v2 files exist.");
console.log("OK: Workspace pages are content-only.");
console.log("OK: User-facing UI does not expose storage/sheet technical messages.");
