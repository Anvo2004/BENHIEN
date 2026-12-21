# Checklist chuẩn bị trước khi chạy thật (Bến Hiên)

Dự án được dựng từ MINIAPP_NONGSON (2026-12-12, commit `4e1a940`) với
credentials/ID/nội dung đặc thù Nông Sơn đã gỡ bỏ, thay bằng placeholder hoặc
để trống + TODO. Các mục dưới đây cần điền/quyết định trước khi Backend chạy đầy
đủ tính năng và lên production. Đánh dấu `[x]` khi xong.

Đã kiểm chứng khi fork (2026-12-12):
- Cổng TTĐT chính thức: `https://benhien.danang.gov.vn` — tiêu đề trang
  "Trang TTĐT xã Bến Hiên - Thành phố Đà Nẵng" (xác nhận xã thuộc TP Đà Nẵng).
  **Chạy CMS14 giống Nông Sơn**: trang tin `/tin-tuc-su-kien` có `div.tinchinh`
  / `a.tieudetin` / `img.anhminhhoa`; 8 chuyên mục `tin-tuc-su-kien/*` trong
  `newsScrapeService.js` đều có tin, 4 mục `đat-va-nguoi/*` còn trống. Trang
  `/van-ban` có bảng `tr.rgRow|rgAltRow` + `a.newPage` → khớp `vanBanService.js`.
  Đã điền `NEWS_SOURCE_URL`/`VAN_BAN_SOURCE_URL` trong `Backend/.env.example`.
- Ranh giới hành chính trên OpenStreetMap: "Xã Bến Hiên, Thành phố Đà Nẵng"
  (relation 19337551), điểm đại diện 15.847293, 107.7183213 — dùng cho quả địa
  cầu ở trang đăng nhập AdminWeb.

## 1. Thông tin cơ bản & thương hiệu

- [x] Tên hiển thị: **"Bến Hiên Số"** (CV 58/CV-VHXH ngày 14/12/2026). Nơi khai báo: `MiniApp/app-config.json`, `MiniApp/index.html`,
      `Backend/scripts/seed-site-content.js` (`branding.appName`, sau khi seed
      thì sửa qua AdminWeb), trang Điều khoản + `SYSTEM_PROMPT` trong
      `Backend/src/app.js`, `Backend/src/services/assistantService.js`.
- [x] Domain production — DNS 123.30.48.104 + **SSL Let's Encrypt (certbot, 2026-12-14)**
      (https://benhienapi.dxvtech.vn chưa phản hồi) — cài Nginx + certbot cho 3 domain:
      `benhien.dxvtech.vn` (MiniApp web mirror), `benhienapi.dxvtech.vn`
      (Backend), `benhienadmin.dxvtech.vn` (AdminWeb). Nếu khác thì sửa:
      `MiniApp/src/data/api-config.js`, `MiniApp/vite.config.js`
      (`preview.allowedHosts`), `Backend/src/config/index.js` (`publicUrl`),
      `CGY1022_DEFAULT_EMAIL`, `.github/workflows/sync-lich-cup-dien.yml`.
- [x] VPS (deploy 2026-12-14): **Backend cổng 4018, MiniApp cổng 3018**; Nginx site
      `benhien`, `benhienapi`, `benhienadmin` (AdminWeb root = `Frontend/AdminWeb/www`, KHÔNG
      phải `dist`); video PCTT đã copy từ Nông Sơn. `/var/www/benhien` (owner `deploy`), PM2 `benhien` (MiniApp) +
      `benhien-backend`, Nginx 3 site. **Chọn cổng còn trống** cho Backend
      (`PORT` trong `Backend/.env`) và MiniApp (`PORT` của `npm run serve`) —
      không trùng cổng các xã đang chạy chung VPS (Thăng Điền, Trà Liên, Nông
      Sơn...).
- [x] Logo: Quốc huy (`docs/Logo.png`, 2026-12-14):
      `MiniApp/src/static/logo-benhien.png`,
      `Frontend/AdminWeb/src/images/logobenhien.jpg`. Giữ nguyên tên file khi
      thay ảnh (đã import ở `home.jsx`, `contact.jsx`, `cong-dan.jsx`,
      `Sidebar.jsx`, `LoginPage.jsx`). Trên VPS cũng đặt
      `Backend/public/brand/logo-benhien.png` (thumbnail khi chia sẻ Mini App).

## 2. Hạ tầng dữ liệu

- [x] MongoDB Atlas: cluster `benhien.648sesp` (project BENHIEN), **database riêng** `benhien` (không dùng chung
      database `nongson` — các collection và token Zalo trong collection
      `Setting` sẽ đè lên nhau) — `MONGO_URI` đã điền `Backend/.env` (2026-12-14). Network Access
      đang mở `0.0.0.0/0` — nên thu hẹp về IP VPS 123.30.48.104 + IP admin.
- [ ] `JWT_SECRET` thật (chuỗi ngẫu nhiên dài) trong `Backend/.env`.
- [ ] `PUBLIC_URL` trong `Backend/.env` = domain API thật.
- [ ] Cloudinary (**tuỳ chọn**): trống thì ảnh lưu `Backend/public/images/`.
- [ ] Upstash Redis (**tuỳ chọn**): trống thì rate-limit dùng bộ đếm RAM.

## 3. Zalo

- [x] **Mini App** ID `2118664387592817793` — đã điền `MiniApp/zmp-cli.json` +
      `MiniApp/.env`. Còn thiếu `ZMP_TOKEN` trong `MiniApp/.env` nếu deploy bằng zmp-cli.
- [x] **Zalo OA** "Thông tin xã Bến Hiên Tp Đà Nẵng" (ID `962624301454833536`):
      `ZALO_APP_ID/APP_SECRET/OA_TOKEN/REFRESH_TOKEN/OA_ID` đã điền `Backend/.env`
      local (access token kiểm tra 2026-12-14: đúng OA, 41 người quan tâm).
      **Refresh token Zalo chỉ dùng được 1 lần** — chỉ để 1 nơi chạy Backend thật
      (VPS) giữ token; chạy Backend local quá ~23h sẽ tự refresh và làm chết token
      trên VPS. Còn thiếu: `ZALO_OA_SECRET_KEY` (tuỳ chọn).
- [ ] Thẻ xác minh domain `zalo-platform-site-verification` cho domain mới —
      `Backend/src/app.js` và `Frontend/AdminWeb/index.html` (đang comment TODO).
- [x] Trang `/dieu-khoan-su-dung`: đầu mối liên hệ = Phòng VH-XH xã (SĐT, email
      theo CV 58). Còn thiếu địa chỉ trụ sở UBND cụ thể.
- [ ] **Đăng bài tự động** (code xong 2026-12-21, port từ bản Quế Phước): tin mới
      trên cổng TTĐT → cào (kèm ngày đăng thật) → tạo "Bài viết" OA đầy đủ (chữ +
      ảnh, PDF thành ảnh từng trang) → gửi "thẻ tin" tới toàn bộ người quan tâm OA
      (7h–20h, mỗi tin 1 lần, chỉ tin đăng trong `NEWS_AUTO_MAX_AGE_DAYS` ngày).
      `ZALO_ARTICLE_ENABLED` là **công tắc tổng**: `false` thì không tự tạo bài, không
      tự gửi thẻ (gửi tay ở AdminWeb vẫn được). Thứ tự bật trên VPS:
      1. `Backend/.env`: `PUBLIC_URL=https://benhienapi.dxvtech.vn`,
         `ZALO_ARTICLE_DEFAULT_COVER=<ảnh https công khai>`,
         `NEWS_SOURCE_URL=https://benhien.danang.gov.vn`, `ZALO_BROADCAST_ENABLED=false`.
      2. Chờ cào tin ≥ 1 lượt (log PM2 có `[News] Đồng bộ`; lượt đầu chạy ngay lúc
         khởi động) — tin cũ được bổ sung `publishedAt`.
      3. `cd Backend && node scripts/backfill-news-zalo-skip.js`.
      4. `ZALO_ARTICLE_ENABLED=true` → `pm2 restart benhien-backend --update-env`.
      5. Gắn Zalo User ID cho tài khoản admin (người đó phải đã quan tâm OA).
      6. AdminWeb → Gửi tin nhắn Zalo → Thẻ tin → chọn 1 tin → **Gửi thử cho tôi**;
         kiểm tra ảnh, tiêu đề, bài OA đủ nội dung. Lỗi tạo bài → kiểm tra app Zalo
         đã có quyền Article API chưa.
      7. Xác nhận công tắc "Tự động gửi tin mới" đang bật (mặc định bật; cấu hình
         "tắt" cũ do máy tự tạo trên DB được chuyển sang bật, mốc `since` = lúc đó).
      8. Theo dõi tin mới đầu tiên (chỉ đọc): `News.zalo.articleId` + `fullContent`,
         `NewsCardSend` có lượt `auto:true`. Lỗi `-227` (không hoạt động > 45 ngày)
         và lỗi người không tương tác 7 ngày là bình thường.

## 4. Tích hợp thành phố / nguồn dữ liệu

- [ ] **Tin tức / Văn bản**: parser đã khớp (xem đầu file) — chỉ cần chép
      `NEWS_SOURCE_URL`, `VAN_BAN_SOURCE_URL` từ `.env.example` sang `.env`.
      Trang chi tiết tin (`parseNewsDetail`) vẫn là parser VNPT → bài OA chỉ có
      tóm tắt (giống Nông Sơn).
- [ ] **Lịch cắt điện**: xác định điện lực phụ trách xã Bến Hiên và trang
      xenvn.com tương ứng → `XENVN_URL` (+ `EVNCPC_ORG_CODE/SUBORG_CODE`; mã
      cũng nằm trong workflow dự phòng `sync-lich-cup-dien.yml`).
- [ ] **Cổng góp ý 1022**: tài khoản riêng hay dùng chung → điền
      `CGY1022_BASE_URL/USERNAME/PASSWORD`, chạy `node scripts/probe-cgy1022.js`
      (read-only), rồi `node scripts/cgy1022-map-categories.js` để điền
      `CGY1022_LINHVUC_MAP`. `CGY1022_NGUON` giữ `Zalo`.
- [ ] **IOCTC** (`tctthc.1022.vn`): điền `IOCTC_USERNAME/PASSWORD` nếu dùng.
- [ ] **Bản đồ số** `bando.danang.gov.vn/?ward=Bến Hiên` (Liên hệ + quick-link
      "Bản đồ"): kiểm tra bản đồ lọc đúng địa giới xã.

## 5. Nội dung (seed)

- [x] (2026-12-14) `node Backend/scripts/seed.js` — superadmin `admin` / `Admin@123`
      (**đổi mật khẩu ngay**) + 6 danh mục phản ánh mặc định.
- [x] (2026-12-14; "Tra cứu hồ sơ" → vpcp.dichvucong.gov.vn/p/home/dvc-tra-cuu-ho-so.html) `node Backend/scripts/seed-app-links.js` — icon/liên kết MiniApp.
- [x] (2026-12-14) `node Backend/scripts/seed-tthc.js` — 8 thủ tục mẫu toàn quốc, cán bộ xã rà lại.
- [ ] `Backend/scripts/seed-site-content.js`: đã chạy 2026-12-14 với dữ liệu **còn trống** — bổ sung qua AdminWeb — địa chỉ trụ sở,
      SĐT/hotline, email, giờ làm việc, các xã cũ hợp thành (`sapXepTu`), công
      an xã, tổng dân số + diện tích (Nông Sơn lấy từ Bản đồ số Đà Nẵng), danh
      sách thôn (bí thư/thôn trưởng/mặt trận), nội dung Văn hóa & Du lịch. Điền
      từ nguồn chính thức rồi mới chạy. Không suy đoán.
- [ ] Văn hóa/Du lịch: script `seed-van-hoa-du-lich.js` của Nông Sơn đã xoá
      (gắn cứng di tích/OCOP Nông Sơn). Nhập qua AdminWeb → Nội dung MiniApp,
      hoặc viết script mới sau khi cào tin (gợi ý: bài về văn hóa Cơ Tu trên cổng).
- [ ] Video Kỹ năng PCTT: copy `Backend/media/pctt-videos` (~166MB, ngoài git)
      từ VPS của Nông Sơn sang `Backend/media/` của Bến Hiên.

## 6. AI

- [ ] `ANTHROPIC_API_KEY` cho Trợ lý số (trống thì chatbot tự tắt, 503).
- [x] Chatbot Chative "Danang AI" cho mục **Trợ lý Công dân số** (2026-12-14): `CHATIVE_WIDGET_URL` trong `Backend/.env` (phần `src` của mã nhúng). Có giá trị thì MiniApp nhúng trang `/tro-ly-cong-dan` của Backend, trống thì dùng Trợ lý số AI nội bộ. Cần đặt cả trong `.env` trên VPS.
- [ ] Form hỏi Tên/Email trước khi chat là cấu hình bên Chative (kênh Website → Pre-chat form), muốn bỏ thì tắt ở đó. Nếu trong app Zalo thật khung chat trắng: thêm `benhienapi.dxvtech.vn`, `messenger.svc.chative.io`, `gateway.svc.chative.io`, `media.chative.io`, `app.cdn.chative.io` vào danh sách domain của Mini App.

## 7. CI/CD

- [ ] Tạo repo GitHub mới + secret `VPS_HOST`, `VPS_DEPLOY_SSH_KEY` (và
      `LICH_CUP_DIEN_INGEST_SECRET` nếu dùng workflow dự phòng). Kiểm tra
      `.github/workflows/deploy.yml` khớp `/var/www/benhien` + tên PM2 trước lần
      push đầu tiên lên `main`.

## 8. Còn lại sau deploy 2026-12-14

- [ ] GitHub repo `Anvo2004/BENHIEN` đang **công khai** — cân nhắc chuyển private.
- [ ] Secret GitHub Actions `VPS_HOST`, `VPS_DEPLOY_SSH_KEY` cho repo BENHIEN (chưa có → mỗi lần push, job deploy báo đỏ; deploy tay trên VPS: xem `.github/workflows/deploy.yml`).
- [ ] Đổi mật khẩu `admin` / `Admin@123` trên https://benhienadmin.dxvtech.vn.
- [ ] Atlas Network Access: thu hẹp `0.0.0.0/0` về 123.30.48.104 + IP admin.
- [ ] Đưa MiniApp lên Zalo (`zmp deploy`, cần `ZMP_TOKEN`) và kiểm tra trên điện thoại: gửi phản ánh (tin cảm ơn qua OA), Phản ánh của tôi, quét QR.
