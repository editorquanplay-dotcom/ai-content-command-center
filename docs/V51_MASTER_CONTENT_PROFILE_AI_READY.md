# V5.1 - Master Content Profile + Collapsible Review

## Trọng tâm nâng cấp

1. Review nhanh Master Content không còn hiển thị nhãn "Dòng con".
2. Mỗi page/kênh là một dòng cha có nút +/- để mở hoặc ẩn danh sách chủ đề bên trong.
3. Bổ sung bộ trường profile để người dùng nhập dễ hiểu và AI đọc ổn định hơn:
   - BRAND PROFILE
   - AUDIENCE PROFILE
   - PRODUCT PROFILE
   - PAIN POINTS
   - TONE OF VOICE
   - CONTENT TEMPLATE
   - AI INSTRUCTIONS
4. Form nhập trường, popup sửa, AI phân tích mô tả, Google Doc, upload file và Apps Script đều đã hỗ trợ các trường profile mới.
5. Content Studio AI Generate đã đọc thêm profile để tạo nội dung đúng chân dung khách hàng, sản phẩm, pain point, giọng văn và bố cục.
6. Tài khoản hiển thị thời gian sử dụng ra ngoài block trạng thái.

## Mẫu profile người dùng có thể tự viết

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
Yêu cầu AI khi viết:
CTA:
Hashtag:
```

## Lưu ý Google Doc

API import Google Doc vẫn đọc theo dạng export text:
`https://docs.google.com/document/d/<DOC_ID>/export?format=txt`

Điều kiện:
- File cần bật quyền "Anyone with the link can view".
- Nếu không bật quyền, hãy tải về .docx hoặc .txt rồi dùng tab Upload file.
- Nội dung sau khi đọc sẽ được AI phân tích thành profile, sau đó người dùng duyệt mới lưu vào Master Sheet.

## Cột Google Sheet được bổ sung

Các cột mới được Apps Script tự thêm nếu chưa có:

```text
BRAND PROFILE
AUDIENCE PROFILE
PRODUCT PROFILE
PAIN POINTS
TONE OF VOICE
CONTENT TEMPLATE
AI INSTRUCTIONS
CHỦ ĐỀ
THỨ ĐĂNG
```

## Luồng AI tạo content sau nâng cấp

Master Sheet → API /api/master-content → Content Studio → /api/content-studio/generate

Khi tạo theo tuần/tháng:
- Chọn đúng chủ đề theo THỨ ĐĂNG.
- Dùng CHỦ ĐỀ để viết hook mới.
- Dùng AUDIENCE PROFILE để viết đúng người đọc.
- Dùng PRODUCT PROFILE và PAIN POINTS để đưa giải pháp đúng bối cảnh.
- Dùng TONE OF VOICE và CONTENT TEMPLATE để giữ giọng văn và bố cục thống nhất.
