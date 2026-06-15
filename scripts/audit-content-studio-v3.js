
const fs = require('fs');
const path = require('path');
const required = [
  'src/app/(workspace)/content-studio/page.tsx',
  'src/app/(workspace)/calendar/page.tsx',
  'src/app/(workspace)/dashboard/page.tsx',
  'src/components/content-studio/CalendarBoard.tsx',
  'src/components/content-studio/ContentEditModal.tsx',
  'src/components/content-studio/ContentStudioClient.tsx',
  'src/components/dashboard/DashboardOverview.tsx',
  'src/components/dashboard/WeeklyCalendarBoard.tsx',
  'src/components/ui/AppIcons.tsx',
  'src/lib/content-calendar-utils.ts',
  'src/lib/content-studio-time.ts',
  'google-apps-script/content_studio_sync_webapp_v3_month_calendar.gs',
];
const missing = required.filter((file) => !fs.existsSync(path.join(process.cwd(), file)));
if (missing.length) {
  console.error('Missing files:');
  missing.forEach((file) => console.error(' - ' + file));
  process.exit(1);
}
const calendarText = fs.readFileSync(path.join(process.cwd(), 'src/components/content-studio/CalendarBoard.tsx'), 'utf8');
if (!calendarText.includes('buildMonthGrid')) {
  console.error('CalendarBoard is not using month grid.');
  process.exit(1);
}
if (calendarText.includes('toISOString()')) {
  console.error('CalendarBoard still contains timezone-prone toISOString usage.');
  process.exit(1);
}
const dashboardText = fs.readFileSync(path.join(process.cwd(), 'src/components/dashboard/DashboardOverview.tsx'), 'utf8');
if (dashboardText.includes('Lịch đăng gần nhất')) {
  console.error('Dashboard still contains old recent-schedule block.');
  process.exit(1);
}
if (!dashboardText.includes('WeeklyCalendarBoard')) {
  console.error('Dashboard is not using the weekly calendar component.');
  process.exit(1);
}
const weeklyText = fs.readFileSync(path.join(process.cwd(), 'src/components/dashboard/WeeklyCalendarBoard.tsx'), 'utf8');
if (!weeklyText.includes('buildWeekCells')) {
  console.error('WeeklyCalendarBoard does not contain weekly calendar logic.');
  process.exit(1);
}
console.log('OK: /calendar uses month calendar view.');
console.log('OK: /dashboard uses weekly calendar view.');
console.log('OK: timezone-prone date rendering removed from CalendarBoard.');
console.log('OK: dashboard old recent-schedule block removed.');
