const fs = require("fs");
const path = require("path");

const required = [
  "src/app/(workspace)/content-studio/page.tsx",
  "src/app/(workspace)/calendar/page.tsx",
  "src/app/api/content-studio/manual/route.ts",
  "src/app/api/content-studio/generate/route.ts",
  "src/app/api/content-studio/calendar/route.ts",
  "src/app/api/content-studio/reschedule/route.ts",
  "src/components/content-studio/ContentStudioClient.tsx",
  "src/components/content-studio/CalendarBoard.tsx",
  "src/lib/content-studio-schema.ts",
  "src/lib/content-studio-post-id.ts",
  "src/lib/content-sheet-sync.ts",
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
];

let hasWrapper = false;

for (const file of workspacePages) {
  const text = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  if (text.includes("UserWorkspaceShell") || text.includes("WorkspaceSidebar")) {
    console.error(`Workspace wrapper/sidebar found in ${file}. Page should be content-only.`);
    hasWrapper = true;
  }
}

if (hasWrapper) process.exit(1);

console.log("OK: Content Studio update files exist.");
console.log("OK: Workspace pages are content-only.");
