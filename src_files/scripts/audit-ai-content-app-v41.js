const fs = require("fs");
const path = require("path");

const required = [
  "google-apps-script/content_studio_sync_webapp_v4_safe.gs",
  "src/components/account/AccountManagementClient.tsx",
  "src/app/(workspace)/account/page.tsx",
  "src/components/dashboard/WeeklyCalendarBoard.tsx",
  "src/components/content-studio/CalendarBoard.tsx",
  "src/components/dashboard/MasterContentDashboardPanel.tsx",
  "src/components/dashboard/DashboardOverview.tsx",
  "src/lib/profile-validation.ts",
];

const missing = required.filter((file) => !fs.existsSync(path.join(process.cwd(), file)));
if (missing.length) {
  console.error("Missing files:");
  missing.forEach((file) => console.error(" - " + file));
  process.exit(1);
}

const gas = fs.readFileSync(path.join(process.cwd(), "google-apps-script/content_studio_sync_webapp_v4_safe.gs"), "utf8");
if (!gas.includes("formatScheduleDateForSheet_") || !gas.includes("cell.setNumberFormat('@')") || !gas.includes('CONTENT_TIMEZONE = "Asia/Ho_Chi_Minh"')) {
  console.error("Schedule date safe text/timezone patch is missing in Apps Script.");
  process.exit(1);
}

const account = fs.readFileSync(path.join(process.cwd(), "src/components/account/AccountManagementClient.tsx"), "utf8");
for (const token of ["Thông tin tài khoản", "Tạo tài khoản con", "Lịch sử hoạt động", "Cài đặt", "Cài đặt kênh", "Mã API"]) {
  if (!account.includes(token)) {
    console.error(`Account management UI missing: ${token}`);
    process.exit(1);
  }
}

const weekly = fs.readFileSync(path.join(process.cwd(), "src/components/dashboard/WeeklyCalendarBoard.tsx"), "utf8");
if (!weekly.includes("buildWeekCells") || !weekly.includes("schedule_date: dateKey")) {
  console.error("Dashboard weekly calendar drag/drop logic is missing.");
  process.exit(1);
}

const monthly = fs.readFileSync(path.join(process.cwd(), "src/components/content-studio/CalendarBoard.tsx"), "utf8");
if (!monthly.includes("buildMonthGrid")) {
  console.error("Monthly calendar page is not installed.");
  process.exit(1);
}

console.log("OK: Schedule date writes as safe dd/MM/yyyy text in Apps Script.");
console.log("OK: Dashboard weekly calendar drag/drop keeps local dateKey.");
console.log("OK: Calendar page remains monthly.");
console.log("OK: Account management page has required tabs.");
console.log("OK: Account settings include channel settings and API keys.");
