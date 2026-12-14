# Tài liệu dự án — Bến Hiên Số

Mini App Zalo "Bến Hiên Số" (xã Bến Hiên, TP Đà Nẵng): đăng tin/cảnh báo qua
OA Zalo, tiếp nhận & đồng bộ phản ánh-góp ý lên Cổng góp ý thành phố, chatbot
hướng dẫn thủ tục hành chính/FAQ, tra cứu tiện ích an sinh xã hội (lịch cắt
điện, lịch y tế, văn bản - chính sách, hồ sơ TTHC...), cùng AdminWeb cho cán bộ
xã xử lý phản ánh và quản trị nội dung.

Dự án được dựng lại từ MINIAPP_NONGSON (2026-12-12; chuỗi fork THANGDIEN →
TRALIEN → NONGSON → BENHIEN — cùng kiến trúc: `Backend/` API Node/Express + MongoDB, `Frontend/AdminWeb/` React
admin, `MiniApp/` Zalo Mini App) — xem [`../CLAUDE.md`](../CLAUDE.md) để biết
tổng quan kỹ thuật và quy ước, và [`SETUP_CHECKLIST.md`](./SETUP_CHECKLIST.md)
cho danh sách việc cần chuẩn bị trước khi lên production (tài khoản MongoDB,
Zalo OA, Cloudinary...).

`Nâng Cấp CGY-Tài liệu mô tả API.docx` là tài liệu API Cổng góp ý 1022 của
thành phố (dùng chung mọi xã, không đặc thù xã nào).

Thư mục này còn trống tài liệu vận hành thực tế (báo cáo triển khai, hướng dẫn
sử dụng cho dân/cán bộ, infographic...) — bổ sung dần khi dự án triển khai
thật, theo mẫu của MINIAPP_THANGDIEN/docs/.
