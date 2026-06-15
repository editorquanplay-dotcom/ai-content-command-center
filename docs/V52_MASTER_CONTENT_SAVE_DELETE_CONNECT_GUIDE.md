# V5.2 - Sửa lỗi Lưu/Xóa Master Content và hướng dẫn kết nối Google Sheet

## 1. Lỗi đang gặp

Trên Dashboard hoặc `/master-content` hiển thị:

```text
Missing MASTER_CONTENT_WEBAPP_URL in .env
```

Khi bấm **Sửa / Lưu / Xóa** có thể báo:

```text
Không lưu được dữ liệu
Không xóa được dữ liệu
```

Nguyên nhân: app đang đọc Google Sheet bằng CSV public nên vẫn xem được dữ liệu, nhưng CSV chỉ đọc được, không thể ghi/xóa. Muốn sửa/xóa/lưu từ app về Google Sheet phải có Google Apps Script Web App và khai báo `MASTER_CONTENT_WEBAPP_URL` trong `.env`.

## 2. Những phần đã sửa trong V5.2

- Không bắt buộc các dòng profile/kênh cha phải có đủ `goal`, `pillar`, `angle`, `topic`, `key_message` mới được lưu.
- Dòng Master Content chỉ cần tối thiểu có `channel_name` để lưu, phù hợp với dữ liệu dạng profile.
- Khi Google Sheet lưu thành công nhưng database local lỗi, API vẫn trả thành công và chỉ ghi cảnh báo.
- Khi chưa cấu hình WebApp, lỗi trả về rõ hướng dẫn cài đặt thay vì chỉ báo chung chung.
- Hỗ trợ cả `MASTER_CONTENT_GID` và `MASTER_CONTENT_SHEET_GID`.
- Bảng Master Content bỏ mô tả dòng con trong dòng cha; chỉ dùng nút `+ / -` để mở hoặc ẩn.

## 3. Cài Google Apps Script Web App

### Bước 1: Mở Google Sheet Master Content

Mở file Google Sheet đang chứa dữ liệu Master Content.

### Bước 2: Mở Apps Script

Vào:

```text
Extensions → Apps Script
```

### Bước 3: Dán code Apps Script

Xóa code cũ trong Apps Script, sau đó copy toàn bộ nội dung file:

```text
MASTER_CONTENT_WEBAPP_FIXED.gs
```

Dán vào Apps Script.

### Bước 4: Kiểm tra cấu hình đầu file

Trong Apps Script, phần đầu file phải có dạng:

```javascript
const MASTER_CONFIG = {
  secret: 'dev-master-content-secret-123456',
  sheetName: 'Master_Content',
  fallbackFirstSheet: true
};
```

Nếu sheet dữ liệu của bạn không tên `Master_Content`, sửa `sheetName` đúng tên sheet thật. Nếu để `fallbackFirstSheet: true`, khi không tìm thấy `Master_Content`, script sẽ dùng sheet đầu tiên.

### Bước 5: Deploy Web App

Vào:

```text
Deploy → New deployment
```

Chọn:

```text
Type: Web app
Execute as: Me
Who has access: Anyone
```

Bấm **Deploy**.

### Bước 6: Copy Web app URL

Sau khi deploy, copy URL dạng:

```text
https://script.google.com/macros/s/AKfycb.../exec
```

## 4. Cấu hình file `.env`

Tại thư mục source app, mở file `.env` và thêm/sửa các dòng sau:

```env
MASTER_CONTENT_SHEET_ID="ID_GOOGLE_SHEET_MASTER"
MASTER_CONTENT_SHEET_GID="0"
MASTER_CONTENT_GID="0"
MASTER_CONTENT_WEBAPP_URL="https://script.google.com/macros/s/AKfycb.../exec"
MASTER_CONTENT_WEBAPP_SECRET="dev-master-content-secret-123456"
```

Trong đó:

- `MASTER_CONTENT_SHEET_ID`: ID nằm giữa `/d/` và `/edit` trong link Google Sheet.
- `MASTER_CONTENT_SHEET_GID`: gid của tab sheet Master Content.
- `MASTER_CONTENT_WEBAPP_URL`: URL Web App vừa deploy.
- `MASTER_CONTENT_WEBAPP_SECRET`: phải trùng với `secret` trong Apps Script.

## 5. Restart app

Sau khi sửa `.env`, bắt buộc tắt app và chạy lại:

```bash
Ctrl + C
npm run dev
```

Sau đó mở lại:

```text
http://localhost:3000/dashboard
http://localhost:3000/master-content
```

## 6. Test kết nối

### Test đọc dữ liệu

Vào `/master-content`, bấm **Tải lại**. Nếu bảng hiện dữ liệu là đọc được.

### Test lưu dữ liệu

1. Bấm **Sửa** một dòng.
2. Thay đổi trường `Chủ đề` hoặc `Thứ đăng`.
3. Bấm **Lưu**.
4. Mở Google Sheet kiểm tra dòng tương ứng đã được cập nhật.

### Test xóa dữ liệu

1. Chọn một dòng test.
2. Bấm **Xóa**.
3. Xác nhận.
4. Mở Google Sheet kiểm tra dòng đã bị xóa.

## 7. Lưu ý quan trọng

- Nếu chỉ cấu hình `MASTER_CONTENT_SHEET_ID` mà chưa cấu hình `MASTER_CONTENT_WEBAPP_URL`, app chỉ đọc được, không thể sửa/xóa Google Sheet.
- Nếu deploy lại Apps Script phiên bản mới, phải copy URL deployment mới nếu Google tạo URL mới.
- Nếu đổi `secret` trong Apps Script thì `.env` cũng phải đổi theo.
- Khi sửa `.env` luôn phải restart `npm run dev`.
