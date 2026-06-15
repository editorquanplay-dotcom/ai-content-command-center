# AI Content App v4.1 - Account Structure + Date Fix

## Lỗi đã sửa

### 1. Dashboard kéo thả cập nhật sai ngày lên Google Sheet
Nguyên nhân thường gặp: Google Sheet nhận Date object hoặc ISO date, dẫn đến lệch ngày theo timezone.

Bản v4.1 sửa bằng cách:
- Dashboard vẫn gửi `schedule_date` dạng `YYYY-MM-DD` theo local dateKey.
- Apps Script chuyển sang ghi cột `lịch_đăng` dạng text `dd/MM/yyyy`.
- Không ghi Date object trực tiếp vào sheet cho cột `lịch_đăng`.
- Cột `updated_at` vẫn ghi text theo `Asia/Ho_Chi_Minh`.

### 2. Mục quản lý tài khoản cần cấu trúc rõ hơn
Đã thiết kế lại `/account` gồm:
- Thông tin tài khoản
- Tạo tài khoản con
- Lịch sử hoạt động
- Cài đặt

Trong tab Cài đặt có:
- Cài đặt kênh
- Mã API

## Cài đặt

```powershell
cd "E:\ai-content-command-center-final"
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install_ai_content_app_v41_account_date_fix.ps1
```

## Audit

```powershell
node scripts/audit-ai-content-app-v41.js
```

Kết quả đúng:

```txt
OK: Schedule date writes as safe dd/MM/yyyy text in Apps Script.
OK: Dashboard weekly calendar drag/drop keeps local dateKey.
OK: Calendar page remains monthly.
OK: Account management page has required tabs.
OK: Account settings include channel settings and API keys.
```

## Thay Apps Script

Copy toàn bộ file:

```txt
google-apps-script/content_studio_sync_webapp_v4_safe.gs
```

Dán thay toàn bộ code cũ trong Apps Script, sau đó deploy lại Web App phiên bản mới.

## Test kéo thả ngày trên Dashboard

1. Mở `/dashboard`
2. Kéo một block sang đúng ngày cần đổi
3. Mở Google Sheet
4. Kiểm tra cột:
   - `lịch_đăng`: đúng ngày dạng `dd/MM/yyyy`
   - `time_post`: dạng `HH:mm`
   - `updated_at`: dạng `dd/MM/yyyy HH:mm:ss`

## Test quản lý tài khoản

1. Mở `/account`
2. Kiểm tra tab:
   - Thông tin tài khoản
   - Tạo tài khoản con
   - Lịch sử hoạt động
   - Cài đặt
3. Vào tab Cài đặt:
   - Bấm Cài đặt kênh → mở `/channels`
   - Bấm Mã API → mở `/account/api-keys`
