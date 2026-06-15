export const APP_GUIDE = `
# Hướng dẫn sử dụng AI Content Command Center

## Tổng quan
Đây là phần mềm quản lý và tự động đăng nội dung lên các kênh mạng xã hội. Bạn có thể tạo bài viết, lên lịch đăng, và hệ thống sẽ tự động đăng bài khi đến giờ.

## Các tính năng chính

### 1. Tạo nội dung (Content Studio)
- **Tự viết / Paste content**: Dán nội dung có sẵn, chọn kênh đăng, chọn ngày giờ và lưu. Sau khi lưu, hệ thống chuyển sang Lịch đăng để bạn xem lại.
- **Tạo content bằng AI**: Nhập chủ đề, mục tiêu, nhóm người đọc → AI sẽ tạo nội dung phù hợp. Chọn nền tảng trước để lọc ra các kênh thuộc nền tảng đó.
- **Bản nháp**: Các nội dung đã lưu ở trạng thái draft sẽ hiện ở đây.

### 2. Lịch đăng (Calendar)
- Hiển thị các bài viết đã lên lịch theo dạng lịch tuần/tháng.
- Click vào bất kỳ bài nào để chỉnh sửa nội dung, thời gian, định dạng, hoặc đăng ngay.
- Các trạng thái: draft (bản nháp), scheduled (đã lên lịch), posted (đã đăng), failed (lỗi).

### 3. Kênh đăng (Channels)
- Quản lý các kênh mạng xã hội: Facebook Fanpage, Facebook cá nhân, TikTok, YouTube, Instagram, LinkedIn.
- Mỗi kênh cần có token hoặc cookie hợp lệ để đăng bài tự động.
- Nếu thấy cảnh báo "Kênh này đang thiếu token", vào đây để cập nhật.

### 4. Master Content
- Thư viện nội dung gốc cho từng chủ đề/kênh.
- AI sẽ dựa vào Master Content để tạo bài viết phù hợp phong cách kênh.

### 5. Kho nội dung (Content Library)
- Lưu trữ tất cả nội dung đã tạo, có thể tìm kiếm và tái sử dụng.

### 6. Tổng quan (Dashboard)
- Xem tổng hợp số bài đã đăng, đang chờ, lịch đăng trong tuần.

### 7. Workflow
- Xem và quản lý các quy trình tự động đăng bài.

## Câu hỏi thường gặp

**Q: Làm sao để đăng bài?**
Có 2 cách: (1) Vào Tạo nội dung → viết/paste nội dung → chọn kênh → đặt status "scheduled" → lưu. Hệ thống sẽ tự đăng khi đến giờ. (2) Vào Lịch đăng → click bài muốn đăng → bấm "Đăng ngay".

**Q: Bài đã lên lịch nhưng chưa được đăng?**
Kiểm tra: (1) Token/cookie của kênh còn hạn không? Vào Kênh đăng để xem. (2) Status bài có phải "scheduled" không? (3) Thời gian đăng đã qua chưa? Hệ thống kiểm tra mỗi 3 phút.

**Q: Làm sao thêm kênh mới?**
Vào Kênh đăng → thêm thông tin kênh vào Google Sheet quản lý (Token, Page ID, Cookie tùy nền tảng).

**Q: Token hết hạn thì sao?**
Facebook Fanpage token dài hạn (60 ngày). Facebook cá nhân dùng cookie, cần cập nhật lại khi hết hạn. Vào Kênh đăng để cập nhật.

**Q: AI tạo content như thế nào?**
Vào tab "Tạo content bằng AI" → nhập chủ đề, mục tiêu, nhóm người đọc → chọn kênh → bấm Tạo. AI sẽ dựa trên Master Content và thông tin bạn cung cấp để viết bài.

**Q: Có thể chỉnh sửa bài sau khi lưu không?**
Có. Vào Lịch đăng → click vào bài muốn sửa → chỉnh sửa → Lưu.

**Q: Định dạng nào được hỗ trợ?**
Text, Ảnh, Video, Reel/Short/TikTok, Carousel (album nhiều ảnh), Link.

**Q: Hệ thống hỗ trợ những nền tảng nào?**
Facebook Fanpage, Facebook cá nhân, TikTok, YouTube, Instagram, LinkedIn.
`;
