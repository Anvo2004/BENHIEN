# Rebrand sang một xã khác (fork lần nữa)

Dự án này là kết quả fork từ MINIAPP_NONGSON (chuỗi THANGDIEN → TRALIEN → NONGSON → BENHIEN)
— codebase này KHÔNG multi-tenant (không có `tenantId`/field phân biệt xã
trong model), mỗi xã là 1 checkout riêng + 1 database riêng. Nếu cần fork
MINIAPP_BENHIEN này sang xã khác, các điểm chạm cần sửa (đã áp dụng khi tạo dự
án này từ Nông Sơn, 2026-12-12):

| File | Cần sửa |
|---|---|
| `docker-compose.yml` | `container_name`, tên network |
| `.github/workflows/deploy.yml`, `sync-lich-cup-dien.yml` | tên workflow, đường dẫn VPS (`/var/www/...`), tên PM2 process, domain API, mã `EVNCPC_ORG_CODE`/`SUBORG_CODE` |
| `Backend/package.json`, `MiniApp/package.json`, `Frontend/AdminWeb/package.json` (+ 2 dòng `name` trong mỗi `package-lock.json`) | trường `name` |
| `Backend/.env.example` | tên database trong `MONGO_URI`, `NEWS_SOURCE_URL`, `CGY1022_DEFAULT_EMAIL`, ghi chú cổng `PORT` trên VPS dùng chung |
| `Backend/src/config/index.js` | `jwtSecret` fallback, `publicUrl` fallback, `vanBanSourceUrl`, `newsSourceUrl`, `evncpc.*`, `cgy1022.defaultEmail` — **không đoán URL/mã của xã mới, để rỗng + TODO nếu chưa xác nhận** |
| `Backend/src/app.js` | thẻ `zalo-platform-site-verification` (riêng theo domain, không tái dùng), `<title>`, **trang `/dieu-khoan-su-dung`** (tên app, tên xã, địa chỉ/hotline/email/website — Zalo bắt buộc khi duyệt bản phát hành) |
| `Backend/src/routes/publicLookup.js` | địa chỉ `FALLBACK` + User-Agent (kèm email liên hệ) của `/reverse-geocode` |
| `Backend/src/routes/publicFeedback.js` | lời cảm ơn gửi dân qua Zalo, thư mục upload ảnh (`<xa>-feedback`) |
| `Backend/src/services/cgy1022Service.js` | `tenDayDu`/`noiDienRa` mặc định gửi lên 1022 |
| `Backend/src/services/newsScrapeService.js`, `vanBanService.js` | User-Agent, nhãn nguồn; **parser phụ thuộc loại CMS của cổng TTĐT xã** (VNPT portal vs CMS14) — kiểm tra trước khi dùng |
| `Backend/src/services/catDienService.js` | chuỗi kiểm tra trang xenvn (nếu gắn tên điện lực) |
| `Backend/src/models/News.js`, `VanBan.js` | giá trị `source` mặc định |
| `Backend/src/services/zaloNewsService.js`, `Backend/src/utils/zaloArticle.js` | tác giả mặc định của bài viết OA |
| `Backend/src/utils/zaloToken.js`, `Backend/src/services/broadcastService.js` | tiền tố khoá lưu trong collection `Setting` (`<xa>_zalo_*`, `<xa>_oa_*`) |
| `Backend/src/services/assistantService.js` | tên xã trong `SYSTEM_PROMPT` |
| `Backend/scripts/seed-site-content.js` | **toàn bộ nội dung** (dân số, văn hóa, du lịch, liên hệ, lãnh đạo) — xoá của xã cũ, không đổi tên rồi giữ |
| `Backend/scripts/seed-app-links.js` | link bản đồ `?ward=...`, link + mô tả "UBND xã" |
| `MiniApp/zmp-cli.json`, `MiniApp/.env.example` | `appId` (Zalo Mini App ID — đăng ký mới trong Zalo Mini App Console) |
| `MiniApp/app-config.json`, `MiniApp/index.html` | `title`/`headerTitle`, `<title>` |
| `MiniApp/src/data/site.js` | `appName`, `shortName`, `province`, `heroCaption`, `wardName` |
| `MiniApp/src/data/api-config.js` | domain Backend production (hardcode, không qua .env) |
| `MiniApp/vite.config.js` | `preview.allowedHosts` |
| `MiniApp/src/static/*`, `Frontend/AdminWeb/src/images/*` | logo, banner (đổi cả tên file + import ở `home.jsx`, `hero-card.jsx`, `contact.jsx`, `Sidebar.jsx`, `LoginPage.jsx`) |
| `MiniApp/src/pages/*.jsx`, `MiniApp/src/components/zalo-oa-card.jsx`, `MiniApp/src/data/use-news.js` | chuỗi mô tả "xã ..." trên từng trang, giá trị dự phòng |
| `Frontend/AdminWeb/index.html` | `<title>`, `description`, thẻ `zalo-platform-site-verification` |
| `Frontend/AdminWeb/src/pages/LoginPage.jsx` | toạ độ `LAT`/`LNG` (quả địa cầu), chuỗi tìm ranh giới Nominatim, chuỗi hiển thị |
| `Frontend/AdminWeb/src/components/layout/Sidebar.jsx`, `DashboardPage.jsx`, `TroCapPage.jsx` | chuỗi hiển thị tên xã, placeholder |
| `CLAUDE.md`, `docs/*`, `.claude/rules/*` | viết lại cho xã mới; `docs/SETUP_CHECKLIST.md` bắt đầu lại từ đầu |

Ngoài git (phải làm tay): copy `Backend/media/pctt-videos` (video kỹ năng PCTT
dùng chung, ~166MB) lên VPS của dự án mới; tạo database MongoDB mới; chạy lại
các script seed.

## Nguyên tắc khi rebrand

- Chuỗi nhận diện xã (tên, slug container/package) — tìm-thay an toàn,
  mechanical. NHƯNG xử lý tay trước các dòng mang *sự thật* về xã cũ (điện lực
  phụ trách, tên thôn/xã cũ trước sáp nhập, SĐT, email...) — tìm-thay mù sẽ
  biến chúng thành thông tin sai về xã mới.
- URL/mã của bên thứ ba đặc thù theo xã (cổng thông tin điện tử, mã điện lực
  EVN CPC, tài khoản CGY1022/IOCTC) — **KHÔNG suy ra bằng tìm-thay** (vd.
  `thangdien.danang.gov.vn` → `tralien.danang.gov.vn` gần như chắc chắn sai,
  domain đó có thể không tồn tại). Để rỗng + comment TODO, dựa vào
  `docs/SETUP_CHECKLIST.md` để xác nhận với xã trước khi điền. Chỉ điền khi đã
  kiểm chứng thật (vd. mở trang và thấy đúng tiêu đề của xã).
- Nội dung mẫu/dữ liệu đã cào (tin tức, ảnh) của xã cũ — xoá hẳn, không đổi
  tên rồi giữ lại (nội dung KHÔNG áp dụng cho xã mới, kể cả sau khi đổi tên).
