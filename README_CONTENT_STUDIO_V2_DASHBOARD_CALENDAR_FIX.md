# Content Studio v2 - Dashboard & Calendar Fix

## Đã sửa

1. Giờ đăng luôn dùng định dạng 24h `HH:mm`
   - UI dùng input text `09:00`, không dùng browser time picker gây lỗi locale.
   - Apps Script ghi cột `time_post` dạng text `HH:mm`, không còn kiểu `1899-12-30T18:00:00.000Z`.

2. Kênh đăng chọn theo tên page thật
   - `Facebook Fanpage`, `Facebook cá nhân`, `TikTok / Reels`, `YouTube` chỉ là optgroup tiêu đề phân loại.
   - Option chọn là tên page/kênh thật.

3. Không hiển thị thông báo kỹ thuật cho người dùng
   - UI chỉ báo: `Đã lưu thành công.`
   - Không nhắc nơi lưu hay đồng bộ kỹ thuật trong màn hình người dùng.

4. Calendar
   - Kéo thả để đổi ngày.
   - Bấm vào block mở popup chỉnh sửa.
   - Popup sửa được: kênh, ngày, giờ, định dạng, status, link media, nội dung.

5. Dashboard
   - Đọc dữ liệu thật từ lịch content.
   - Có KPI.
   - Có biểu đồ tròn theo status.
   - Có biểu đồ cột theo ngày.
   - Có calendar kéo thả/chỉnh sửa trực tiếp trên dashboard.

## Cài đặt

```powershell
cd "E:\ai-content-command-center-final"
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install_content_studio_v2_dashboard_calendar_fix.ps1
```

## Apps Script

Copy toàn bộ file:

```text
google-apps-script/content_studio_sync_webapp_v2.gs
```

dán thay toàn bộ code cũ trong Apps Script.

Quan trọng: dòng secret phải là:

```js
const CONTENT_WEBAPP_SECRET = "content_secret_1996";
```

Sau đó bấm Save và Deploy lại Web App.

## ENV

Trong `.env` phải có:

```env
CONTENT_WEBAPP_URL="https://script.google.com/macros/s/.../exec"
CONTENT_WEBAPP_SECRET="content_secret_1996"
```

## Restart app

```powershell
Ctrl + C
Remove-Item -Recurse -Force ".\.next" -ErrorAction SilentlyContinue
npm run dev
```

## Kiểm tra

```powershell
node scripts/audit-content-studio-v2.js
```

Kết quả đúng:

```text
OK: Content Studio v2 files exist.
OK: Workspace pages are content-only.
OK: User-facing UI does not expose storage/sheet technical messages.
```

## Test UI

1. Mở `/content-studio`
2. Chọn tab `Tự viết / Paste content`
3. Chọn kênh page thật, ví dụ `Bác sĩ Hương Y học lối sống`
4. Nhập giờ dạng `09:00`
5. Lưu nội dung
6. Mở Sheet kiểm tra cột `time_post` là `09:00`

## Test Calendar

1. Mở `/calendar`
2. Kéo card sang ngày khác
3. Bấm card để mở popup chỉnh sửa
4. Sửa giờ thành `14:30`
5. Bấm Lưu
6. Kiểm tra Sheet: `time_post = 14:30`

## Test Dashboard

1. Mở `/dashboard`
2. KPI phải có dữ liệu.
3. Biểu đồ tròn hiển thị theo status.
4. Calendar bên dưới có thể kéo thả/chỉnh sửa.
