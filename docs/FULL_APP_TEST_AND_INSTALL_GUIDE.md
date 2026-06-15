# Hướng dẫn cài đặt và test tổng thể AI Content Command Center v4

## 1. Cài package

```powershell
cd "E:\ai-content-command-center-final"
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install_ai_content_app_v4_safe_standardized.ps1
```

## 2. Thay Apps Script mới

Copy toàn bộ file:

```txt
google-apps-script/content_studio_sync_webapp_v4_safe.gs
```

Dán thay toàn bộ code cũ trong Apps Script.

Secret:

```js
const CONTENT_WEBAPP_SECRET = "content_secret_1996";
const CONTENT_TIMEZONE = "Asia/Ho_Chi_Minh";
```

Deploy lại Web App bằng phiên bản mới.

## 3. Kiểm tra .env

```env
CONTENT_WEBAPP_URL="https://script.google.com/macros/s/.../exec"
CONTENT_WEBAPP_SECRET="content_secret_1996"
```

## 4. Cài Profile Guard

Mở:

```txt
src/app/(workspace)/layout.tsx
```

Thêm:

```tsx
import ProfileCompletionGuard from "@/components/account/ProfileCompletionGuard";
```

Trong layout, đặt:

```tsx
<ProfileCompletionGuard />
```

ở bên trong AppShell/workspace layout.

## 5. Restart

```powershell
Ctrl + C
Remove-Item -Recurse -Force ".\.next" -ErrorAction SilentlyContinue
npm run dev
```

## 6. Audit

```powershell
node scripts/audit-ai-content-app-v4.js
```

Kết quả đúng:

```txt
OK: Apps Script updated_at uses Asia/Ho_Chi_Minh text format.
OK: Dashboard Master Content panel exists and is mounted.
OK: Dashboard uses weekly calendar.
OK: Calendar page uses monthly calendar.
OK: Profile validation and guard exist.
OK: Mindmap files exist.
```

## 7. Test Apps Script bằng PowerShell

```powershell
$url = "https://script.google.com/macros/s/WEB_APP_ID/exec"

$body = @{
  secret = "content_secret_1996"
  action = "upsert_content_post"
  item = @{
    channel_name = "Bác sĩ Hương Y học lối sống"
    sheet_name = "Bác sĩ Hương Y học lối sống"
    platform = "facebook_page"
    content = "TEST v4 kiểm tra updated_at theo giờ Việt Nam"
    format = "Text"
    schedule_date = "2026-06-04"
    time_post = "09:30"
    status = "draft"
    media_link = ""
  }
} | ConvertTo-Json -Depth 10

$bytes = [System.Text.Encoding]::UTF8.GetBytes($body)

$response = Invoke-WebRequest `
  -UseBasicParsing `
  -Method Post `
  -Uri $url `
  -ContentType "application/json; charset=utf-8" `
  -Body $bytes

$response.StatusCode
[System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray())
```

Kiểm tra Sheet:
- `time_post` phải là `09:30`
- `updated_at` phải dạng `dd/MM/yyyy HH:mm:ss`
- Không còn dạng ISO lệch giờ

## 8. Test Dashboard

Mở:

```txt
http://localhost:3000/dashboard
```

Kiểm tra:
- KPI content có dữ liệu
- Biểu đồ trạng thái có màu phân biệt
- Dashboard Master Content xuất hiện
- Calendar trên Dashboard là dạng tuần
- Kéo thả card cập nhật đúng ngày
- Bấm card mở popup chỉnh sửa

## 9. Test Lịch đăng

Mở:

```txt
http://localhost:3000/calendar
```

Kiểm tra:
- Calendar là dạng tháng
- Có mã màu theo kênh
- Có badge trạng thái
- Kéo thả không lệch ngày
- Popup chỉnh sửa hoạt động

## 10. Test Content Studio

Mở:

```txt
http://localhost:3000/content-studio
```

Test:
- Tự viết/Paste content
- Tạo content bằng AI
- Lưu bản nháp
- Giờ đăng HH:mm
- Kênh đăng là tên page thật, không phải tiêu đề phân loại

## 11. Test tài khoản cá nhân

Mở:

```txt
http://localhost:3000/account/profile
```

Test lỗi:
- Email sai: `abc@`
- Phone sai: `123`
- Thiếu họ tên
- Thiếu công ty
- Thiếu vai trò

Test đúng:
- Email: `user@example.com`
- Phone: `0987654321`
- Nhập đủ thông tin
- Bấm lưu

## 12. Test bắt buộc cập nhật sau 3 ngày

Trên trình duyệt, mở DevTools → Console:

```js
localStorage.setItem("ai_content_first_seen_at", new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString());
localStorage.removeItem("ai_content_profile_completed_at");
localStorage.removeItem("ai_content_user_profile");
location.reload();
```

Kết quả đúng:
- App hiển thị overlay yêu cầu cập nhật thông tin cá nhân
- Bấm cập nhật mở `/account/profile`
