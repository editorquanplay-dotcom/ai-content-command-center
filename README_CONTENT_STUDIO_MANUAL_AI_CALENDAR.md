# Content Studio Manual + AI + Calendar Drag Update

## Tính năng mới

1. Content Studio có 3 tab:
   - Tự viết / Paste content
   - Tạo content bằng AI
   - Bản nháp

2. Luồng tự viết/paste:
   - Chọn kênh đăng
   - Chọn thời gian đăng
   - Chọn định dạng đăng
   - Nhập link media
   - Chọn status
   - Lưu và đồng bộ vào Google Sheet

3. Post ID ngắn gọn:
   - Tự tạo theo kênh, ví dụ: `BSHY-0603-01`
   - Apps Script sẽ tạo ID theo kênh và ngày

4. Lịch đăng dạng calendar:
   - Hiển thị content theo tuần
   - Card có tag kênh, status, giờ, định dạng
   - Kéo thả card sang ngày khác
   - Tự cập nhật lại ngày/giờ trong Google Sheet

## File cập nhật

```text
src/app/(workspace)/content-studio/page.tsx
src/app/(workspace)/calendar/page.tsx
src/app/api/content-studio/manual/route.ts
src/app/api/content-studio/generate/route.ts
src/app/api/content-studio/calendar/route.ts
src/app/api/content-studio/reschedule/route.ts
src/components/content-studio/ContentStudioClient.tsx
src/components/content-studio/CalendarBoard.tsx
src/lib/content-studio-schema.ts
src/lib/content-studio-post-id.ts
src/lib/content-sheet-sync.ts
google-apps-script/content_studio_sync_webapp.gs
scripts/audit-content-studio-update.js
```

## Cài đặt

```powershell
cd "E:\ai-content-command-center-final"
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install_content_studio_manual_ai_calendar.ps1
```

Nếu project vẫn ở thư mục cũ, script sẽ tự dùng:

```text
E:\ai-content-command-center-starter\ai-content-command-center
```

## Apps Script

Mở file:

```text
google-apps-script/content_studio_sync_webapp.gs
```

Copy vào Google Apps Script của file Sheet quản lý content.

Đổi:

```js
const CONTENT_WEBAPP_SECRET = 'CHANGE_ME_SECRET';
```

thành secret thật, ví dụ:

```js
const CONTENT_WEBAPP_SECRET = 'content-secret-123456';
```

Deploy Web App:
- Execute as: Me
- Who has access: Anyone with the link

Lấy URL `/exec`.

## .env

Thêm:

```env
CONTENT_WEBAPP_URL="https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
CONTENT_WEBAPP_SECRET="content-secret-123456"
OPENAI_CONTENT_MODEL="gpt-4.1-mini"
```

## Kiểm tra

```powershell
node scripts/audit-content-studio-update.js
Remove-Item -Recurse -Force ".\.next" -ErrorAction SilentlyContinue
npm run dev
```

Mở:

```text
http://localhost:3000/content-studio
http://localhost:3000/calendar
```

## Test tự viết/paste

1. Vào `/content-studio`
2. Chọn `Tự viết / Paste content`
3. Nhập content
4. Chọn kênh, ngày, giờ, định dạng, link media
5. Bấm `Lưu nội dung`
6. Kiểm tra Sheet:
   - Đúng sheet kênh
   - Có `post_id`
   - Có `page`
   - Có `lịch_đăng`
   - Có `time_post`
   - Có `status`
   - Có `định_dạng`
   - Có `message_log`
   - Có `media_link`
   - Có trong `Calendar page`

## Test Calendar kéo thả

1. Vào `/calendar`
2. Kéo một card sang ngày khác
3. Kiểm tra Sheet:
   - `lịch_đăng` đổi theo ngày mới
   - `time_post` giữ nguyên
   - `updated_at` được cập nhật
