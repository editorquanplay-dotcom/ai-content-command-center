# V5.0 - Cập nhật Master Content theo Review nhanh, dòng con, Chủ đề và lịch theo thứ

## Các hạng mục đã cập nhật

### 1. Review nhanh Master Content trên Dashboard
- Chuyển từ bảng preview 6 dòng sang danh sách dạng cuộn.
- Có thể sửa/xóa trực tiếp ngay tại Dashboard.
- Khi bấm **Sửa**, mở popup chỉnh sửa và lưu lại vào Master Sheet.
- Danh sách được nhóm theo từng page/kênh.

### 2. Page có nhiều nội dung hiển thị dạng dòng con
- Mỗi page/kênh là một dòng cha.
- Các nội dung/chủ đề thuộc cùng page được hiển thị thành dòng con.
- Tránh tình trạng một page xuất hiện lặp lại nhiều dòng chính.

### 3. Đổi Hook thành Chủ đề
- Trên UI, trường **Hook** được đổi nhãn thành **Chủ đề**.
- Dữ liệu vẫn tương thích với cột `HOOK` cũ để không làm hỏng Google Sheet hiện tại.
- AI Content Studio sẽ dùng **Chủ đề** trong Master Content để tự tạo hook mới khi viết bài.

### 4. Set lịch theo thứ cho Master Content
- Bổ sung trường **Lịch theo thứ** gồm: Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6, Thứ 7, Chủ nhật.
- Khi tạo content bằng AI theo tuần/tháng, hệ thống ưu tiên lấy đúng chủ đề có lịch theo thứ tương ứng.
- Nếu Master Content chưa set thứ, hệ thống fallback về tạo theo số ngày mặc định.

### 5. Kho mô tả nội dung dạng cuộn khi dữ liệu dài
- Bảng Master Content chuyển sang chế độ cuộn khi dữ liệu vượt 50 dòng.
- Header bảng được cố định để dễ rà soát.

## File chính đã thay đổi

- `src/components/dashboard/MasterContentDashboardPanel.tsx`
- `src/components/master-content/MasterContentInlineTable.tsx`
- `src/components/master-content/MasterContentEditOverlay.tsx`
- `src/app/(workspace)/master-content/page.tsx`
- `src/components/content-studio/ContentStudioClient.tsx`
- `src/app/api/content-studio/generate/route.ts`
- `src/app/api/master-content/route.ts`
- `src/app/api/master-content/approve/route.ts`
- `src/lib/master-content-schema.ts`
- `src/lib/master-content-ui.ts`
- `src/lib/master-content-local-analyzer.ts`
- `src/lib/master-content-openai-analyzer.ts`
- `MASTER_CONTENT_WEBAPP_FIXED.gs`

## Cột Google Sheet nên có

Cột cũ vẫn chạy được. Để dùng đủ tính năng, Master Sheet nên có thêm:

- `THỨ ĐĂNG`

Cột `HOOK` hiện được hiểu là **Chủ đề** để giữ tương thích dữ liệu cũ.

## Cách test nhanh

1. Mở `/master-content`.
2. Thêm hoặc sửa một dòng Master Content.
3. Nhập **Chủ đề** và chọn **Lịch theo thứ**.
4. Vào `/dashboard`, kiểm tra Review nhanh Master Content có cuộn, sửa/xóa được.
5. Vào `/content-studio` → Tạo content bằng AI → chọn kế hoạch 1 tuần hoặc 1 tháng.
6. Kiểm tra bản nháp sinh ra có ngày đúng với lịch theo thứ đã set trong Master Content.
