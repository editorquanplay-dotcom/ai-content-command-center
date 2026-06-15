# V5.4 - AI tạo content tuần/tháng theo Master Content và lịch hiện hành

## 1. Nội dung đã cập nhật

### Content Studio - Tạo content bằng AI
- Khi chọn kênh, app lọc Master Content đúng theo tên kênh/page thật.
- Lọc tên kênh theo dạng chuẩn hóa, tránh lỗi khác dấu, khác hoa/thường hoặc thừa khoảng trắng.
- Bổ sung trường **Ngày đăng** cho chế độ tạo nội dung đơn.
- Với chế độ tuần/tháng, trường này đổi thành **Ngày bắt đầu**.
- Khi tạo tuần/tháng, app kiểm tra Master Content đã set đủ **Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6, Thứ 7, Chủ nhật** theo khoảng thời gian chọn hay chưa.

### Thiếu Master Content theo thứ
Nếu kênh chưa có chủ đề cho một số thứ trong lịch:
- App hiển thị ghi chú nhỏ màu vàng.
- Có nút **Bổ sung Master Content** để chuyển sang module Master Content.
- Có nút **Bỏ qua và dùng 1 chủ đề cho toàn bộ lịch**.
- Nếu người dùng bỏ qua, hệ thống sẽ dùng chủ đề đầu tiên hiện có của kênh để tạo cho toàn bộ tuần/tháng.

### Đủ Master Content theo thứ
Nếu đã đủ chủ đề theo thứ:
- Tạo kế hoạch 1 tuần = đúng 7 bản nháp theo 7 ngày liên tiếp từ ngày bắt đầu.
- Tạo kế hoạch 1 tháng = đúng 30 bản nháp theo 30 ngày liên tiếp từ ngày bắt đầu.
- Mỗi ngày lấy đúng Master Content đã set cho thứ tương ứng.
- Nếu một thứ có nhiều chủ đề, hệ thống xoay vòng theo thứ tự.

## 2. Các file đã sửa

```text
src/components/content-studio/ContentStudioClient.tsx
src/app/api/content-studio/generate/route.ts
src/app/api/content-studio/manual/route.ts
src/app/api/content-studio/update/route.ts
scripts/test-v54-calendar-and-content-plan.js
scripts/test-v54-sheet-sync-contract.js
```

## 3. Kiểm tra lịch hiện hành

Đã thêm script kiểm tra:

```bash
node scripts/test-v54-calendar-and-content-plan.js
```

Script kiểm tra:
- Tuần chứa ngày 03/06/2026 bắt đầu từ Thứ 2 ngày 01/06/2026.
- Thứ tự hiển thị tuần là T2, T3, T4, T5, T6, T7, CN.
- Kế hoạch tuần bắt đầu từ 03/06/2026 tạo đúng chuỗi:
  - Thứ 4 03/06/2026
  - Thứ 5 04/06/2026
  - Thứ 6 05/06/2026
  - Thứ 7 06/06/2026
  - Chủ nhật 07/06/2026
  - Thứ 2 08/06/2026
  - Thứ 3 09/06/2026

## 4. Kiểm tra đồng bộ Google Sheet

Đã thêm script kiểm tra contract đồng bộ:

```bash
node scripts/test-v54-sheet-sync-contract.js
```

Script kiểm tra:
- Next API có action `upsert_content_post`, `list_content_posts`, `reschedule_content_post`.
- Apps Script có action tương ứng.
- Payload `schedule_date` được map sang cột `lịch_đăng`.
- Payload `content` được map sang cột `message_log`.
- Apps Script ghi ngày lên Sheet dạng `dd/MM/yyyy`.
- Ví dụ `2026-06-03` được ghi thành `03/06/2026`.

## 5. Lưu ý kiểm tra thực tế

Trong môi trường sandbox chưa có `.env` thật và chưa có quyền gọi WebApp Google Apps Script của bạn, nên chưa thể test ghi trực tiếp vào Google Sheet thật. Phần đã kiểm tra là contract code và logic ngày/thứ/tháng. Sau khi bạn cấu hình `.env`, cần test trực tiếp bằng thao tác lưu một bản nháp lên Sheet.
