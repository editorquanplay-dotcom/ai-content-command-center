# V5.6 - Sửa lỗi đồng bộ AI_API_KEYS

## 1. Lỗi đã gặp

Thông báo trên giao diện:

```text
Đã lưu API key và cấu hình model. Lưu ý: Chưa đồng bộ được AI_API_KEYS sheet: Missing AI_KEYS_WEBAPP_URL or CONTENT_WEBAPP_URL in .env
```

Ý nghĩa:

- API key đã lưu vào database local của app.
- Nhưng app chưa ghi được sang Google Sheet `AI_API_KEYS` vì thiếu WebApp URL trong `.env` hoặc WebApp hiện tại chưa hỗ trợ action `upsert_ai_api_key`.

## 2. Cập nhật trong V5.6

### 2.1. App tự nhận nhiều biến WebApp URL hơn

Thứ tự ưu tiên khi đồng bộ `AI_API_KEYS`:

1. `AI_KEYS_WEBAPP_URL`
2. `MASTER_CONTENT_WEBAPP_URL`
3. `CONTENT_WEBAPP_URL`
4. `CONTENT_SYNC_WEBAPP_URL`
5. `CONTENT_SHEET_WEBAPP_URL`

Secret tương ứng:

1. `AI_KEYS_WEBAPP_SECRET`
2. `MASTER_CONTENT_WEBAPP_SECRET`
3. `CONTENT_WEBAPP_SECRET`
4. `CONTENT_SYNC_WEBAPP_SECRET`
5. `CONTENT_SHEET_WEBAPP_SECRET`
6. `N8N_WEBHOOK_SECRET`

### 2.2. Có Apps Script tổng hợp mới

File mới:

```text
google-apps-script/content_studio_sync_webapp_v56_ai_keys.gs
```

File này hỗ trợ đồng thời:

- `upsert_content_post`
- `list_content_posts`
- `reschedule_content_post`
- `list_channels`
- `upsert_ai_api_key`
- `delete_ai_api_key`
- `list_ai_api_keys`

Vì vậy bạn có thể dùng **một WebApp URL chung** cho Content Studio và AI API Keys.

### 2.3. Giao diện không báo xanh sai nữa

Nếu lưu vào database thành công nhưng chưa đồng bộ được sheet, app sẽ:

- Hiển thị thông báo xanh: đã lưu trong hệ thống.
- Hiển thị cảnh báo vàng riêng: chưa đồng bộ được sheet và nguyên nhân.

## 3. Cách sửa nhanh nhất

### Bước 1: Copy patch V5.6

Giải nén file patch và copy đè vào project hiện tại.

### Bước 2: Mở Google Sheet quản lý

Mở file Google Sheet đang dùng để lưu Content / Kênh / Master Content.

Chọn:

```text
Extensions → Apps Script
```

### Bước 3: Dán Apps Script tổng hợp V5.6

Copy toàn bộ nội dung file:

```text
google-apps-script/content_studio_sync_webapp_v56_ai_keys.gs
```

Dán vào Apps Script.

Đầu file có secret:

```javascript
const CONTENT_WEBAPP_SECRET = "content_secret_1996";
```

Nếu bạn dùng secret khác trong `.env`, sửa tại đây cho trùng.

### Bước 4: Deploy lại WebApp

Chọn:

```text
Deploy → New deployment → Web app
```

Thiết lập:

```text
Execute as: Me
Who has access: Anyone
```

Bấm **Deploy** và copy URL dạng:

```text
https://script.google.com/macros/s/AKfycb.../exec
```

### Bước 5: Cập nhật `.env`

Cách khuyến nghị: dùng chung `CONTENT_WEBAPP_URL`.

```env
CONTENT_WEBAPP_URL="https://script.google.com/macros/s/AKfycb.../exec"
CONTENT_WEBAPP_SECRET="content_secret_1996"

AI_KEYS_WEBAPP_URL="https://script.google.com/macros/s/AKfycb.../exec"
AI_KEYS_WEBAPP_SECRET="content_secret_1996"
```

Nếu không muốn tạo biến `AI_KEYS_WEBAPP_URL`, V5.6 vẫn có thể fallback sang `CONTENT_WEBAPP_URL`, miễn là bạn đã deploy đúng file V5.6 ở bước trên.

### Bước 6: Restart app

```bash
Ctrl + C
npm install
npx prisma generate
npm run dev
```

Mở lại:

```text
http://localhost:3000/account/api-keys
```

## 4. Cách test đồng bộ sheet AI_API_KEYS

### Test trên giao diện

1. Vào **Tài khoản → Kênh & API / API Keys**.
2. Chọn `OpenAI chính thức`.
3. Nhập API key.
4. Tick:

```text
Bật provider này
Đặt làm AI mặc định cho toàn hệ thống
Đồng bộ vào sheet AI_API_KEYS
```

5. Bấm **Lưu API key và module AI**.
6. Mở Google Sheet kiểm tra có tab mới:

```text
AI_API_KEYS
```

7. Kiểm tra có dòng provider `openai`.

### Test bằng PowerShell

Thay URL và secret thật:

```powershell
$body = @{
  secret = "content_secret_1996"
  action = "upsert_ai_api_key"
  item = @{
    provider = "openai"
    label = "OpenAI chính thức"
    provider_type = "openai"
    base_url = "https://api.openai.com/v1"
    default_model = "gpt-4.1-mini"
    models = "gpt-4.1-mini`ngpt-4.1`ngpt-4o-mini"
    encrypted_key = "test-encrypted"
    masked_key = "sk-...test"
    enabled = "TRUE"
    is_default = "TRUE"
    updated_at = (Get-Date).ToString("s")
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method Post -Uri "https://script.google.com/macros/s/AKfycb.../exec" -ContentType "application/json" -Body $body
```

Kết quả đúng:

```json
{
  "ok": true,
  "action": "upsert_ai_api_key",
  "sheet": "AI_API_KEYS"
}
```

## 5. Nếu vẫn báo lỗi

### Lỗi: Missing AI_KEYS_WEBAPP_URL, MASTER_CONTENT_WEBAPP_URL or CONTENT_WEBAPP_URL

Kiểm tra `.env` có ít nhất một biến URL thật, không phải placeholder.

Sai:

```env
AI_KEYS_WEBAPP_URL="https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
```

Đúng:

```env
AI_KEYS_WEBAPP_URL="https://script.google.com/macros/s/AKfycbxxxxxxxx/exec"
```

### Lỗi: WebApp hiện tại chưa hỗ trợ action AI_API_KEYS

Bạn đang dùng Apps Script cũ. Hãy deploy lại file:

```text
google-apps-script/content_studio_sync_webapp_v56_ai_keys.gs
```

### Lỗi: Unauthorized

Secret trong Apps Script và `.env` không trùng nhau.

Kiểm tra:

```javascript
const CONTENT_WEBAPP_SECRET = "content_secret_1996";
```

và:

```env
CONTENT_WEBAPP_SECRET="content_secret_1996"
AI_KEYS_WEBAPP_SECRET="content_secret_1996"
```
