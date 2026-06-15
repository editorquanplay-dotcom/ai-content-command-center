# Content Studio v3.1 - Dashboard Week Calendar + Calendar Page Month View

## Đã sửa theo yêu cầu mới

1. **Dashboard chỉ hiển thị calendar theo tuần**
   - Dashboard dùng component riêng: `src/components/dashboard/WeeklyCalendarBoard.tsx`.
   - Vẫn có kéo thả đổi ngày.
   - Vẫn bấm block để mở popup chỉnh sửa.

2. **Mục Lịch đăng vẫn hiển thị calendar theo tháng**
   - Trang `/calendar` tiếp tục dùng `src/components/content-studio/CalendarBoard.tsx`.
   - Calendar tháng 6x7, có lùi/tháng tới, hôm nay, tải lại.

3. **Giữ các sửa lỗi v3**
   - Không lệch ngày khi kéo thả.
   - Màu trạng thái rõ ràng.
   - Màu kênh riêng cho block.
   - Dashboard bỏ block `Lịch đăng gần nhất`.
   - UI dạng card/class hiện đại, có icon.

## Cài đặt

```powershell
cd "E:\ai-content-command-center-final"
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install_content_studio_v31_dashboard_week_calendar.ps1
```

## Audit

```powershell
node scripts/audit-content-studio-v3.js
```

Kết quả đúng:

```text
OK: /calendar uses month calendar view.
OK: /dashboard uses weekly calendar view.
OK: timezone-prone date rendering removed from CalendarBoard.
OK: dashboard old recent-schedule block removed.
```

## Restart

```powershell
Ctrl + C
Remove-Item -Recurse -Force ".\.next" -ErrorAction SilentlyContinue
npm run dev
```

## Kiểm tra giao diện

- Mở `/dashboard`: calendar dưới dashboard phải là **theo tuần**.
- Mở `/calendar`: calendar phải là **theo tháng**.
