# V5.7 - Luồng tự động đăng bài n8n dùng ID/Token từ App và Google Sheet

## 1. Mục tiêu

Bản V5.7 chuyển mô hình đăng bài tự động sang hướng:

```text
App → Google Sheet quản lý kênh → App đọc bài đến lịch → n8n đăng bài bằng HTTP Request → App cập nhật Posted/Failed về Sheet
```

Điểm quan trọng: workflow n8n không cần tạo credential riêng cho từng page/kênh. App sẽ đọc `ID`, `Token`, `Nền tảng`, `Tên kênh` từ file quản lý rồi truyền sang n8n trong payload.

## 2. Kết luận khi nghiên cứu node n8n trong ảnh

### 2.1 Node YouTube chính thức của n8n

Node YouTube trong ảnh là node credential-based. Nghĩa là n8n yêu cầu tạo OAuth credential trước trong n8n. Nó không phù hợp với yêu cầu “người dùng nhập token trong app/file quản lý rồi tự add vào node lúc chạy”.

Giải pháp V5.7: dùng `HTTP Request` với Bearer token từ payload. Với YouTube, bước hiện tại khởi tạo resumable upload. Để upload video hoàn chỉnh cần thêm bước tải binary từ `media_url` và PUT vào URL trả về trong header `Location`.

### 2.2 Node Facebook/TikTok BotZVN

Các node BotZVN trong ảnh dùng credential dropdown. Credential đó nằm trong n8n, không tự động đổi theo từng dòng Google Sheet. Vì vậy không thể “tự add token vào credential node” nếu người dùng chưa tạo credential trong n8n.

Giải pháp V5.7:

- Fanpage: ưu tiên HTTP Request qua Meta Graph API bằng `page_id` + `page_access_token` từ sheet.
- Facebook cá nhân: không có luồng official ổn định để post tự động qua Graph API giống fanpage. Nếu muốn dùng BotZVN session/cookie thì vẫn phải có credential/session tương ứng trong n8n hoặc tự xây custom API trung gian. Bản V5.7 trả lỗi rõ để tránh báo đăng thành công giả.
- TikTok: dùng TikTok Content Posting API qua HTTP Request bằng Bearer token từ sheet.
- LinkedIn: dùng HTTP Request với `author_urn`/`channel_id` và token từ sheet.

## 3. File đã thêm/sửa

```text
src/lib/publish-automation.ts
src/lib/content-sheet-sync.ts
src/app/api/publish/scheduled/route.ts
src/app/api/publish/route.ts
google-apps-script/content_studio_sync_webapp_v57_publish_automation.gs
workflows/n8n/ai-content-scheduled-cron-v57.json
workflows/n8n/ai-content-auto-publish-dynamic-token-v57.json
scripts/test-v57-n8n-publish-flow.js
docs/V57_N8N_AUTO_PUBLISH_DYNAMIC_TOKEN_GUIDE.md
.env.example
```

## 4. Chuẩn file quản lý kênh

Trong tab quản lý kênh, nên có tối thiểu các cột:

```text
Tên kênh | Nền tảng | ID | Token | Sheet | Active
```

Gợi ý giá trị `Nền tảng`:

```text
facebook_page
facebook_profile
tiktok
youtube
linkedin
```

Ý nghĩa:

- `Tên kênh`: đúng tên kênh/page người dùng chọn trong app.
- `ID`: page_id, channel_id, author_urn hoặc object id tương ứng nền tảng.
- `Token`: access token hoặc bearer token dùng để gọi API.
- `Sheet`: tên sheet con lưu bài của kênh.
- `Active`: true/false.

## 5. Cấu hình .env

```env
CONTENT_WEBAPP_URL="https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
CONTENT_WEBAPP_SECRET="content_secret_1996"

CONTENT_SHEET_ID="ID_FILE_GOOGLE_SHEET_QUAN_LY"
CHANNEL_SETTINGS_SHEET_NAME="Quản lý Page"
CHANNEL_SETTINGS_SHEET_GID="GID_TAB_QUAN_LY_PAGE"

N8N_BASE_URL="https://hoctoanchuong1.io.vn"
N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"

# Nếu n8n chạy trên VPS/cloud, APP_BASE_URL phải là domain public của app.
# Không dùng localhost nếu n8n không chạy cùng máy với app.
APP_BASE_URL="https://your-public-app-domain.com"
```

## 6. Deploy Apps Script V5.7

1. Mở Google Sheet quản lý.
2. Chọn `Extensions → Apps Script`.
3. Copy file:

```text
google-apps-script/content_studio_sync_webapp_v57_publish_automation.gs
```

4. Dán vào Apps Script.
5. Kiểm tra secret:

```javascript
const CONTENT_WEBAPP_SECRET = "content_secret_1996";
```

6. Deploy:

```text
Deploy → New deployment → Web app
Execute as: Me
Who has access: Anyone
```

7. Copy WebApp URL vào `CONTENT_WEBAPP_URL`.

## 7. Import workflow n8n

Vào n8n tại:

```text
https://hoctoanchuong1.io.vn/
```

Import 2 file:

```text
workflows/n8n/ai-content-auto-publish-dynamic-token-v57.json
workflows/n8n/ai-content-scheduled-cron-v57.json
```

Sau khi import:

1. Mở workflow `AI Content - Auto Publish Dynamic Token V57`.
2. Active workflow.
3. Copy Production URL của webhook `/app-publish`.
4. Dán URL đó vào `.env`:

```env
N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish"
```

5. Mở workflow `AI Content - Scheduled Auto Post Cron V57`.
6. Đảm bảo biến môi trường n8n có:

```env
APP_BASE_URL="https://domain-public-cua-app"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"
```

7. Active workflow cron.

## 8. Luồng hoạt động sau khi cài

### 8.1 Cron n8n

Workflow cron chạy mỗi 5 phút:

```text
Every 5 Minutes → Fetch Due Posts From App → Has Due Posts → Split Due Posts → Publish Each Via App
```

### 8.2 App lọc bài đến lịch

Endpoint:

```text
GET /api/publish/scheduled
```

App sẽ:

1. Đọc `Calendar page`.
2. Lọc bài có `status = scheduled`.
3. Kiểm tra `lịch_đăng + time_post <= thời điểm hiện tại` theo giờ Việt Nam.
4. Join `Tên kênh` với tab quản lý kênh để lấy `ID` và `Token`.
5. Trả về danh sách bài đủ điều kiện đăng.

### 8.3 App gọi workflow đăng

Endpoint:

```text
POST /api/publish
```

App sẽ:

1. Kiểm tra bài có đủ `post_id`, `platform`, `channel_id`, `token`, `message/media`.
2. Cập nhật trạng thái tạm thời thành `publishing` để tránh cron chạy trùng.
3. Gọi `N8N_PUBLISH_WEBHOOK_URL`.
4. Nếu n8n trả `ok: true`, cập nhật `status = posted`.
5. Nếu lỗi, cập nhật `status = failed` và ghi lỗi vào sheet.

## 9. Mapping nền tảng

### 9.1 Facebook Fanpage

Dữ liệu cần có:

```text
platform = facebook_page
ID = page_id
Token = page_access_token
```

Workflow dùng HTTP Request:

```text
/{page_id}/feed    cho text/link
/{page_id}/photos  cho ảnh URL
/{page_id}/videos  cho video URL cơ bản
```

### 9.2 Facebook cá nhân

Dữ liệu cần có nếu vẫn muốn thử với BotZVN:

```text
platform = facebook_profile
ID = user_id hoặc profile id
Token = session/cookie/token do công cụ thứ ba cấp
```

Lưu ý: bản V5.7 không tự inject credential vào BotZVN node vì n8n credential không được thiết kế để đổi động theo từng item. Nếu cần đăng Facebook cá nhân, nên dùng một trong hai hướng:

1. Giữ là nhắc đăng/share thủ công.
2. Tạo custom API trung gian của bạn để nhận `token/session` từ App rồi thực hiện đăng. Khi đó n8n chỉ gọi HTTP Request đến custom API.

### 9.3 TikTok

Dữ liệu cần có:

```text
platform = tiktok
ID = TikTok open_id hoặc channel id tham chiếu nội bộ
Token = access_token có quyền đăng
media_link = URL video công khai
```

Workflow dùng:

```text
POST https://open.tiktokapis.com/v2/post/publish/video/init/
```

### 9.4 YouTube

Dữ liệu cần có:

```text
platform = youtube
ID = channel_id
Token = OAuth access token hợp lệ
media_link = URL video
```

Workflow V5.7 đang khởi tạo resumable upload. Để tự động upload video hoàn chỉnh, cần mở rộng thêm bước:

```text
Download media_url as binary → PUT binary to Location header from YouTube Upload Init
```

### 9.5 LinkedIn

Dữ liệu cần có:

```text
platform = linkedin
ID = urn:li:person:xxx hoặc urn:li:organization:xxx
Token = access_token
```

Workflow dùng:

```text
POST https://api.linkedin.com/v2/ugcPosts
```

## 10. Test từ đầu đến cuối

### 10.1 Test code trong app

```bash
npm install
npx prisma generate
node scripts/test-v57-n8n-publish-flow.js
```

Kỳ vọng:

```text
PASS V5.7: n8n dynamic-token publish workflows, app APIs, and sheet status sync are wired.
```

### 10.2 Test Apps Script

Dùng PowerShell hoặc Postman:

```powershell
$body = @{
  secret = "content_secret_1996"
  action = "list_content_posts"
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Method Post -Uri "CONTENT_WEBAPP_URL" -ContentType "application/json" -Body $body
```

Kỳ vọng có `items`.

Test cập nhật trạng thái:

```powershell
$body = @{
  secret = "content_secret_1996"
  action = "update_publish_result"
  item = @{
    post_id = "POST_ID_TEST"
    status = "posted"
    status_column = "status_fb"
    platform_status = "Posted"
    result_link = "https://facebook.com/test"
  }
} | ConvertTo-Json -Depth 10

Invoke-RestMethod -Method Post -Uri "CONTENT_WEBAPP_URL" -ContentType "application/json" -Body $body
```

### 10.3 Test lấy bài đến lịch

```powershell
Invoke-RestMethod `
  -Method Get `
  -Uri "http://localhost:3000/api/publish/scheduled?limit=5" `
  -Headers @{ "x-app-secret" = "dev-n8n-secret-123456" }
```

Kỳ vọng:

```text
ok = true
items = danh sách bài scheduled đã đến giờ
```

### 10.4 Test đăng một bài qua App

Copy một item từ `/api/publish/scheduled`, sau đó POST:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3000/api/publish" `
  -Headers @{ "x-app-secret" = "dev-n8n-secret-123456" } `
  -ContentType "application/json" `
  -Body ($item | ConvertTo-Json -Depth 20)
```

Kỳ vọng:

- Nếu token đúng: Sheet chuyển `status = posted`.
- Nếu token sai: Sheet chuyển `status = failed`, có lỗi trong nội dung/log.

### 10.5 Test n8n

1. Mở workflow `AI Content - Auto Publish Dynamic Token V57`.
2. Bấm `Execute workflow`.
3. Gửi test payload vào webhook test URL.
4. Kiểm tra node `Normalize Publish Payload` có đủ:

```text
post_id
platform
channel_id
token
message
media_url
```

5. Kiểm tra node HTTP tương ứng trả response.
6. Active workflow.
7. Mở workflow cron và Active.

## 11. Các lỗi thường gặp

### 11.1 n8n không gọi được app

Nguyên nhân thường gặp: `APP_BASE_URL` trong n8n đang để `http://localhost:3000` nhưng n8n chạy trên VPS/cloud.

Cách sửa: dùng domain public của app hoặc dùng tunnel.

### 11.2 Bài không được lấy ra để đăng

Kiểm tra:

- `status` phải là `scheduled`.
- `lịch_đăng` đúng định dạng `dd/MM/yyyy` hoặc `yyyy-MM-dd`.
- `time_post` đúng `HH:mm`.
- Giờ hiện tại đã vượt thời gian đăng.

### 11.3 Thiếu ID/token

Vào `/channels`, kênh nào đỏ thì bổ sung `ID` và `Token` trong file quản lý.

### 11.4 Facebook cá nhân không tự đăng

Đây không phải lỗi của app. Do node BotZVN dùng credential tĩnh trong n8n và Facebook cá nhân không giống Fanpage API. Muốn tự động hoàn toàn cần custom API trung gian hoặc credential BotZVN cài trước.

## 12. Kết luận nghiệm thu

Bản V5.7 đã hoàn thiện phần lõi:

- App đọc ID/token từ file quản lý.
- Dropdown/app không cần người dùng thao tác thêm trong n8n theo từng kênh.
- n8n workflow dùng HTTP Request động thay vì credential tĩnh.
- App tự cập nhật `publishing`, `posted`, `failed` về Calendar page và sheet con.
- Có test script kiểm tra cấu trúc workflow, API route và Apps Script action.
