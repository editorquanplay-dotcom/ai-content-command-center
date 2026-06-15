# V5.3 - Đồng bộ danh sách kênh đăng từ file quản lý

## Mục tiêu cập nhật

Bản này xử lý các vấn đề ở module **Kênh đăng** và **Content Studio**:

1. Trang `/channels` không còn hiển thị card cứng theo nền tảng.
2. Trang `/channels` đọc danh sách kênh thật từ file Google Sheet quản lý.
3. Kênh thiếu `ID` hoặc `Token` được báo đỏ để người dùng cập nhật.
4. Dropdown chọn kênh trong `/content-studio` chỉ hiển thị **tên kênh thật**.
5. Các dòng nhóm như `Facebook cá nhân`, `Fanpage`, `Kênh đăng`, `NHÓM ...` bị loại khỏi dropdown.
6. API `/api/content-studio/channels` ưu tiên đọc từ tab quản lý kênh, sau đó mới fallback sang Apps Script Content WebApp.

---

## Cấu trúc tab quản lý kênh trong Google Sheet

Nên tạo hoặc kiểm tra tab quản lý kênh với tên:

```text
Quản lý Page
```

Các cột khuyến nghị:

```text
Tên kênh | Nền tảng | ID | Token | Sheet | Active
```

Có thể dùng tên cột thay thế, app vẫn đọc được:

### Cột tên kênh
```text
Tên kênh
TÊN KÊNH
channel_name
channel
page
name
Tên Page
```

### Cột nền tảng
```text
Nền tảng
platform
Loại kênh
```

Giá trị nền tảng nên dùng:

```text
facebook_page
facebook_profile
tiktok
youtube
linkedin
```

### Cột ID
```text
ID
Page ID
page_id
channel_id
facebook_page_id
```

### Cột Token
```text
Token
access_token
page_token
long_lived_token
refresh_token
credential
```

### Cột Sheet
```text
Sheet
sheet_name
Tên sheet
tab
```

### Cột Active
```text
Active
status
trạng thái
```

Giá trị tắt kênh:

```text
false
0
no
không
inactive
off
ngừng
```

---

## Dòng nhóm không nên đưa vào dropdown

App tự loại các dòng nhóm sau:

```text
Facebook cá nhân
Fanpage
Facebook Fanpage
Kênh đăng
TikTok
YouTube
LinkedIn
Google Sheet
NHÓM ...
```

Vì vậy tab quản lý có thể vẫn giữ dòng nhóm để dễ nhìn, nhưng dropdown tạo content sẽ chỉ lấy các dòng kênh thật.

---

## Cấu hình `.env`

Kiểm tra file `.env`:

```env
CONTENT_SHEET_ID="ID_GOOGLE_SHEET_QUAN_LY"
CHANNEL_SETTINGS_SHEET_NAME="Quản lý Page"
CHANNEL_SETTINGS_SHEET_GID="GID_TAB_QUAN_LY_PAGE"

CONTENT_WEBAPP_URL="https://script.google.com/macros/s/DEPLOYMENT_ID/exec"
CONTENT_WEBAPP_SECRET="content_secret_1996"
```

Trong đó:

- `CONTENT_SHEET_ID`: ID file Google Sheet quản lý.
- `CHANNEL_SETTINGS_SHEET_NAME`: tên tab chứa danh sách kênh.
- `CHANNEL_SETTINGS_SHEET_GID`: gid của tab chứa danh sách kênh.
- `CONTENT_WEBAPP_URL`: dùng cho lưu content/lấy lịch qua Apps Script.
- `CONTENT_WEBAPP_SECRET`: phải trùng với Apps Script.

---

## Cách lấy Google Sheet ID

Link dạng:

```text
https://docs.google.com/spreadsheets/d/12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw/edit#gid=457301490
```

Thì:

```text
CONTENT_SHEET_ID=12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw
CHANNEL_SETTINGS_SHEET_GID=457301490
```

---

## Cách cập nhật Apps Script

Mở file:

```text
google-apps-script/content_studio_sync_webapp_v4_safe.gs
```

Copy toàn bộ code và dán vào Apps Script đang gắn với file Google Sheet.

Sau đó deploy lại:

```text
Deploy → Manage deployments → Edit → New version → Deploy
```

Hoặc tạo mới:

```text
Deploy → New deployment → Web app
Execute as: Me
Who has access: Anyone
```

Copy Web App URL vào `.env`.

---

## Cách chạy lại local

Sau khi copy patch:

```bash
npm install
npx prisma generate
npm run dev
```

Mở:

```text
http://localhost:3000/channels
http://localhost:3000/content-studio
```

---

## Cách kiểm tra

### Test 1: Trang kênh đăng

1. Vào `/channels`.
2. Bấm **Tải lại**.
3. Kiểm tra danh sách kênh được đọc từ tab `Quản lý Page`.
4. Dòng nào thiếu ID hoặc token sẽ có nền đỏ và badge `Thiếu ID` / `Thiếu token`.

### Test 2: Dropdown tạo content

1. Vào `/content-studio`.
2. Mở dropdown **Kênh đăng**.
3. Dropdown chỉ còn tên kênh thật.
4. Không còn dòng nhóm như `Facebook cá nhân`, `Fanpage`, `Kênh đăng`.

### Test 3: Cập nhật kênh

1. Vào `/channels`.
2. Bấm **Cập nhật** ở dòng thiếu ID/token.
3. Nhập ID/token.
4. Bấm **Lưu cập nhật kênh**.
5. Nếu n8n/AppScript đã cấu hình đúng, dữ liệu sẽ được ghi lại vào file quản lý.
6. Bấm **Tải lại** để kiểm tra trạng thái.

---

## Lỗi thường gặp

### 1. Không đọc được danh sách kênh

Kiểm tra:

```env
CONTENT_SHEET_ID
CHANNEL_SETTINGS_SHEET_NAME
CHANNEL_SETTINGS_SHEET_GID
```

Đồng thời bật quyền xem file hoặc dùng Apps Script proxy.

### 2. Dropdown vẫn có dòng nhóm

Cần copy đúng patch các file:

```text
src/lib/content-channel-options.ts
src/lib/channel-settings.ts
src/app/api/content-studio/channels/route.ts
src/components/content-studio/ContentStudioClient.tsx
```

Sau đó restart app.

### 3. Bấm cập nhật kênh nhưng không lưu

Kiểm tra:

```env
N8N_CHANNEL_UPSERT_WEBHOOK_URL
N8N_WEBHOOK_SECRET
```

và workflow n8n nhận payload cập nhật kênh.
