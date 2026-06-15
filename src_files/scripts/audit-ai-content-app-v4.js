const fs = require("fs");
const path = require("path");

const required = [
  "google-apps-script/content_studio_sync_webapp_v4_safe.gs",
  "src/components/dashboard/MasterContentDashboardPanel.tsx",
  "src/components/dashboard/DashboardOverview.tsx",
  "src/components/dashboard/WeeklyCalendarBoard.tsx",
  "src/components/content-studio/CalendarBoard.tsx",
  "src/components/account/ProfileCompletionGuard.tsx",
  "src/components/account/ProfilePageClient.tsx",
  "src/app/(workspace)/account/profile/page.tsx",
  "src/lib/profile-validation.ts",
  "src/lib/auth-validation.ts",
  "mindmap/AI_Content_Command_Center_Mindmap.md",
  "mindmap/AI_Content_Command_Center_Mindmap.html",
  "docs/FULL_APP_TEST_AND_INSTALL_GUIDE.md",
];

const missing = required.filter((file) => !fs.existsSync(path.join(process.cwd(), file)));

if (missing.length) {
  console.error("Missing files:");
  missing.forEach((file) => console.error(" - " + file));
  process.exit(1);
}

const gas = fs.readFileSync(path.join(process.cwd(), "google-apps-script/content_studio_sync_webapp_v4_safe.gs"), "utf8");
if (!gas.includes('CONTENT_TIMEZONE = "Asia/Ho_Chi_Minh"') || !gas.includes("formatDateTimeLocal_") || !gas.includes("cell.setNumberFormat('@')")) {
  console.error("Apps Script updated_at timezone/text format patch is missing.");
  process.exit(1);
}

const dashboard = fs.readFileSync(path.join(process.cwd(), "src/components/dashboard/DashboardOverview.tsx"), "utf8");
if (!dashboard.includes("MasterContentDashboardPanel")) {
  console.error("Dashboard Master Content panel is not mounted.");
  process.exit(1);
}
if (!dashboard.includes("WeeklyCalendarBoard")) {
  console.error("Dashboard is not using weekly calendar.");
  process.exit(1);
}

const monthlyCalendar = fs.readFileSync(path.join(process.cwd(), "src/components/content-studio/CalendarBoard.tsx"), "utf8");
if (!monthlyCalendar.includes("buildMonthGrid")) {
  console.error("Calendar page is not using monthly calendar.");
  process.exit(1);
}

const profileValidation = fs.readFileSync(path.join(process.cwd(), "src/lib/profile-validation.ts"), "utf8");
if (!profileValidation.includes("isValidEmail") || !profileValidation.includes("isValidVietnamPhone") || !profileValidation.includes("shouldRequireProfileUpdate")) {
  console.error("Profile validation functions are missing.");
  process.exit(1);
}

console.log("OK: Apps Script updated_at uses Asia/Ho_Chi_Minh text format.");
console.log("OK: Dashboard Master Content panel exists and is mounted.");
console.log("OK: Dashboard uses weekly calendar.");
console.log("OK: Calendar page uses monthly calendar.");
console.log("OK: Profile validation and guard exist.");
console.log("OK: Mindmap files exist.");
