# V5.5 - Nâng cấp hệ thống API Key, Master Content AI và hành trình import file/link

## 1. Mục tiêu bản V5.5

Bản V5.5 tập trung hoàn thiện 4 nhóm việc:

1. Các block trong mục Tài khoản có thể bấm để chuyển nhanh tới mục cài đặt tương ứng.
2. Đồng bộ một nguồn API Key chung cho:
   - Tạo content AI trong Content Studio
   - AI phân tích Master Content
   - AI đọc Google Doc / upload file / mô tả tự do
3. Tạo sheet chung `AI_API_KEYS` để lưu cấu hình provider/model/API key đã mã hóa.
4. Tối ưu luồng đọc file/link dài để AI tách thành nhiều bản draft Master Content, người dùng duyệt từng dòng trước khi lưu.

## 2. Cấu trúc API Key mới

### 2.1 Provider hỗ trợ

Hệ thống hỗ trợ:

- OpenAI chính thức
- Claude / Anthropic chính thức
- Google Gemini chính thức
- Woku Shop / bên thứ 3 dạng OpenAI-compatible
- Provider OpenAI-compatible khác

### 2.2 Cách hệ thống chọn key

Thứ tự ưu tiên:

1. Key mặc định được lưu tại `/account/api-keys` trong database.
2. Nếu database chưa có key, fallback sang `.env`:
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
   - `GEMINI_API_KEY`
3. Nếu không có key, app dùng local fallback để vẫn tạo được bản nháp mẫu.

### 2.3 Sheet lưu trữ chung

Sheet được tạo tự động với tên:

```text
AI_API_KEYS
```

Các cột:

```text
provider
label
provider_type
base_url
default_model
models
encrypted_key
masked_key
enabled
is_default
updated_at
```

Lưu ý: sheet không lưu API key thô. App mã hóa key bằng `AI_KEYS_ENCRYPTION_SECRET`, sau đó mới đồng bộ `encrypted_key` và `masked_key`.

## 3. Luồng Master Content AI mới

### 3.1 Nhập mô tả tự do

Người dùng vào:

```text
/master-content → Viết mô tả
```

Người dùng có thể viết theo mẫu:

```text
Tên kênh:
Nền tảng:
Profile thương hiệu/kênh:
Profile khách hàng/người đọc:
Sản phẩm/dịch vụ:
Pain point / insight:
Mục tiêu:
Content Pillar:
Content Angle:
Chủ đề:
Thứ đăng:
Mẫu bố cục:
Giọng văn:
CTA:
Hashtag:
```

AI sẽ phân tích thành draft, không lưu ngay.

### 3.2 Nhập từ Google Doc

Người dùng vào:

```text
/master-content → Google Doc
```

Dán link Google Doc. File cần bật quyền:

```text
Anyone with the link can view
```

Nếu Google Doc có nhiều kênh, nhiều chủ đề hoặc nhiều thứ đăng, AI sẽ tách thành nhiều bản draft.

### 3.3 Upload file

Người dùng vào:

```text
/master-content → Upload file
```

Hỗ trợ:

```text
.txt
.md
.docx
.pdf
```

File dài có nhiều nội dung sẽ được AI tách thành nhiều draft.

### 3.4 Duyệt trước khi lưu

Người dùng vào tab:

```text
Duyệt
```

Tại đây người dùng kiểm tra/sửa:

- Kênh
- Mục tiêu
- Pillar
- Angle
- Profile thương hiệu
- Profile khách hàng
- Profile sản phẩm
- Pain point
- Giọng văn
- Mẫu bố cục
- Chủ đề
- Thứ đăng
- CTA
- Hashtag

Sau đó bấm:

```text
Duyệt và lưu
```

Dữ liệu sẽ được ghi vào Master Sheet và database local.

## 4. Luồng tạo content AI sau khi có Master Content

1. Vào `/content-studio`.
2. Chọn tab `Tạo content bằng AI`.
3. Chọn kênh chính.
4. App tự load Master Content theo đúng kênh.
5. Nếu tạo kế hoạch tuần/tháng:
   - Đủ thứ đăng: AI dùng lần lượt chủ đề theo thứ.
   - Thiếu thứ đăng: app nhắc người dùng bổ sung hoặc cho phép bỏ qua để dùng 1 chủ đề cho toàn bộ lịch.
6. AI dùng provider mặc định trong `/account/api-keys` để tạo bản nháp.
7. Người dùng duyệt bản nháp và lưu vào Google Sheet lịch đăng.

## 5. Cài đặt chi tiết

### Bước 1: Copy patch

Giải nén file patch-only V5.5 và copy đè vào project hiện tại.

### Bước 2: Cập nhật database

Chạy:

```bash
npm install
npx prisma generate
npx prisma migrate dev
```

Nếu dùng database local chưa cần migration lịch sử, có thể dùng:

```bash
npx prisma db push
```

### Bước 3: Cài biến môi trường

Mở `.env`, bổ sung:

```env
AI_KEYS_ENCRYPTION_SECRET="chuoi-bi-mat-co-dinh-it-nhat-32-ky-tu"
AI_KEYS_WEBAPP_URL="https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
AI_KEYS_WEBAPP_SECRET="content_secret_1996"
```

Các biến fallback nếu muốn:

```env
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""
GEMINI_API_KEY=""
OPENAI_CONTENT_MODEL="gpt-4.1-mini"
ANTHROPIC_MODEL="claude-3-5-sonnet-latest"
GEMINI_MODEL="gemini-1.5-flash"
```

### Bước 4: Deploy Apps Script lưu API Key

Mở Google Sheet quản lý.

Chọn:

```text
Extensions → Apps Script
```

Copy file:

```text
google-apps-script/ai_api_keys_webapp_v55.gs
```

Dán vào Apps Script.

Kiểm tra secret:

```javascript
const AI_KEYS_CONFIG = {
  secret: 'content_secret_1996',
  sheetName: 'AI_API_KEYS',
};
```

Deploy:

```text
Deploy → New deployment → Web app
Execute as: Me
Who has access: Anyone
```

Copy WebApp URL vào `.env`.

### Bước 5: Restart app

```bash
Ctrl + C
npm run dev
```

## 6. Cài API Key trong app

Vào:

```text
/account → Kênh & API → Mã API
```

Hoặc mở trực tiếp:

```text
/account/api-keys
```

Thiết lập:

### OpenAI chính thức

```text
Provider: OpenAI chính thức
Loại provider: OpenAI chính thức
Base URL: https://api.openai.com/v1
Model mặc định: gpt-4.1-mini
API key: sk-...
```

### Claude chính thức

```text
Provider: Claude / Anthropic chính thức
Loại provider: Anthropic/Claude chính thức
Base URL: https://api.anthropic.com
Model mặc định: claude-3-5-sonnet-latest
API key: sk-ant-...
```

### Gemini chính thức

```text
Provider: Google Gemini chính thức
Loại provider: Google Gemini chính thức
Base URL: https://generativelanguage.googleapis.com
Model mặc định: gemini-1.5-flash
API key: ...
```

### Woku Shop / bên thứ 3

```text
Provider: Woku Shop / bên thứ 3
Loại provider: OpenAI-compatible / bên thứ 3
Base URL: nhập đúng endpoint nhà cung cấp cấp
Model mặc định: chọn model được cấp trong dashboard
API key: key nhà cung cấp cấp
```

Nếu nhà cung cấp có danh sách model riêng, điền mỗi model một dòng trong ô `Danh sách module/model cho dropdown`.

## 7. Hướng dẫn test toàn bộ app

### Test 1: Account block

1. Vào `/account`.
2. Bấm block `Tài khoản chính` → mở tab thông tin tài khoản.
3. Bấm block `Tài khoản con` → mở tab tài khoản con.
4. Bấm block `Kênh & API` → mở tab cài đặt.
5. Bấm block `Hoạt động` → mở lịch sử hoạt động.

### Test 2: API Key

1. Vào `/account/api-keys`.
2. Chọn OpenAI hoặc provider bên thứ 3.
3. Nhập API key, base URL, model.
4. Bấm lưu.
5. Kiểm tra database có record `AiProviderKey`.
6. Mở Google Sheet, kiểm tra có tab `AI_API_KEYS`.
7. Kiểm tra key trong sheet là `encrypted_key`, không phải key thô.

### Test 3: Master Content từ mô tả

1. Vào `/master-content`.
2. Chọn `Viết mô tả`.
3. Dán mẫu có 2-3 chủ đề.
4. Bấm `AI phân tích dữ liệu`.
5. Kiểm tra tab `Duyệt` có nhiều draft.
6. Sửa một draft.
7. Bấm `Duyệt và lưu`.
8. Kiểm tra Master Sheet đã có dòng mới.

### Test 4: Master Content từ Google Doc

1. Bật quyền Google Doc: `Anyone with the link can view`.
2. Vào `/master-content → Google Doc`.
3. Dán link.
4. Bấm đọc và phân tích.
5. Kiểm tra số draft được tạo.

### Test 5: Content Studio AI

1. Vào `/content-studio`.
2. Chọn `Tạo content bằng AI`.
3. Chọn kênh có Master Content.
4. Chọn tạo 1 tuần hoặc 1 tháng.
5. Nếu thiếu thứ đăng, kiểm tra cảnh báo và nút bổ sung.
6. Bấm bỏ qua nếu muốn dùng 1 chủ đề cho toàn lịch.
7. Bấm `Giao việc cho Ban AI`.
8. Kiểm tra draft có đúng ngày, thứ, giờ đăng.
9. Lưu draft và kiểm tra Google Sheet lịch đăng.

### Test 6: Đồng bộ ngày/thứ

Chạy:

```bash
node scripts/test-v54-calendar-and-content-plan.js
node scripts/test-v54-sheet-sync-contract.js
node scripts/test-v55-ai-provider-and-master-flow.js
```

Kết quả mong đợi:

```text
PASS
```

## 8. File đã thay đổi chính

- `src/app/api/ai-keys/route.ts`
- `src/app/(workspace)/account/api-keys/page.tsx`
- `src/lib/ai-provider-registry.ts`
- `src/lib/ai-provider-runtime.ts`
- `src/lib/api-keys-sheet-sync.ts`
- `src/lib/ai.ts`
- `src/lib/master-content-openai-analyzer.ts`
- `src/lib/master-content-local-analyzer.ts`
- `src/app/api/content-studio/generate/route.ts`
- `src/components/account/AccountManagementClient.tsx`
- `src/components/master-content/MasterContentInlineTable.tsx`
- `google-apps-script/ai_api_keys_webapp_v55.gs`
- `prisma/schema.prisma`
- `prisma/migrations/20260603000000_ai_provider_v55/migration.sql`
