require("dotenv").config();
const path = require("path");

module.exports = {
  port: process.env.PORT || 4000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || "benhien-jwt-secret-2026",

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  upstash: {
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  },

  zalo: {
    appId: process.env.ZALO_APP_ID,
    appSecret: process.env.ZALO_APP_SECRET,
    oaToken: process.env.ZALO_OA_TOKEN,
    refreshToken: process.env.ZALO_REFRESH_TOKEN,
    // Khoá bí mật OA (oa.zalo.me → Cài đặt → Bảo mật) — dùng để xác thực chữ ký
    // webhook (X-ZEvent-Signature), KHÁC với ZALO_APP_SECRET. Để trống thì
    // webhook vẫn nhận request bình thường, chỉ bỏ qua bước xác thực chữ ký.
    oaSecretKey: process.env.ZALO_OA_SECRET_KEY || "",
    // ID Official Account — MiniApp dùng cho nút Quan tâm/Bỏ quan tâm OA ở tab Công dân.
    // Trống thì ẩn nút.
    oaId: process.env.ZALO_OA_ID || "",
  },

  corsOrigin: process.env.CORS_ORIGIN || "*",

  // Tên miền ngoài .gov.vn được phép làm liên kết trong MiniApp (chủ thể là CQNN, VD báo đài
  // địa phương) — phân tách bằng dấu phẩy. Để trống = chỉ cho .gov.vn. Xem utils/linkPolicy.js.
  allowedLinkDomains: process.env.ALLOWED_LINK_DOMAINS || "",

  // URL công khai của Backend — để tạo LINK TUYỆT ĐỐI cho file gửi qua Zalo OA
  // (Zalo cần URL đầy đủ https://...; link tương đối bị bọc thành zalo.me/nf).
  // DNS benhienapi.dxvtech.vn → 123.30.48.104, đã có SSL (kiểm tra 2026-12-20). Cũng
  // là gốc URL Zalo tải ảnh tin đã thu nhỏ + ảnh trang PDF (utils/publicMedia.js) —
  // phải là https công khai. Đặt PUBLIC_URL trong .env để ghi đè.
  publicUrl: process.env.PUBLIC_URL || "https://benhienapi.dxvtech.vn",

  // ===== Trợ lý số (Claude API) — tự tắt (503) nếu thiếu API key =====
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || "",
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
  },

  // ===== Trợ lý Công dân số — chatbot Chative (livechat) =====
  // URL script nhúng messenger.js do Chative cấp (Chative → kênh Website → mã nhúng,
  // lấy phần src="..."). Có giá trị thì mục "Trợ lý Công dân số" của MiniApp mở
  // chatbot này (trang /tro-ly-cong-dan, xem app.js); trống thì dùng Trợ lý số AI
  // nội bộ (Claude) như cũ. Chỉ nhận URL https thuộc *.chative.io.
  chative: {
    widgetUrl: process.env.CHATIVE_WIDGET_URL || "",
  },

  // Thư mục chứa media tĩnh nặng (video Kỹ năng PCTT) — nằm ngoài git, phục vụ
  // qua express.static, không bị đụng tới bởi git pull / npm ci khi deploy.
  mediaDir: process.env.MEDIA_DIR || path.join(__dirname, "..", "..", "media"),

  // ===== Lịch cắt điện (EVN CPC public API) =====
  // TODO: chưa xác định điện lực nào phụ trách xã Bến Hiên (xem
  // docs/SETUP_CHECKLIST.md) — để trống XENVN_URL thì đồng bộ tự bỏ qua. Nguồn
  // xenvn.com của 1 điện lực thường gộp chung NHIỀU xã trong cùng feed; dân tự
  // chọn khu vực mình qua bộ lọc "chọn trạm" trong MiniApp (lich-cup-dien.jsx).
  evncpc: {
    apiUrl: process.env.EVNCPC_API_URL || "https://cskh-api.cpc.vn/api/remote/outages/area",
    orgListUrl:
      process.env.EVNCPC_ORG_LIST_URL || "https://cskh-api.cpc.vn/api/remote/organizations",
    orgCode: process.env.EVNCPC_ORG_CODE || "",
    subOrgCode: process.env.EVNCPC_SUBORG_CODE || "",
    // GitHub Actions cron job (sync-lich-cup-dien.yml) gọi EVN CPC từ hạ tầng
    // GitHub rồi đẩy dữ liệu qua route ingest này (VPS có thể bị chặn gọi thẳng
    // cskh-api.cpc.vn — xem README của workflow).
    ingestSecret: process.env.LICH_CUP_DIEN_INGEST_SECRET || "",
    // Nguồn thay thế: cào trang bên thứ 3 xenvn.com (đăng lại lịch cắt điện).
    // URL mẫu Thăng Điền: https://xenvn.com/lich-cup-dien/dien-luc-thang-binh-pc05ff/
    // — path "dien-luc-thang-binh-pc05ff" đổi theo mã điện lực từng khu vực.
    xenvnUrl: process.env.XENVN_URL || "",
  },

  // ===== Văn bản - Chính sách =====
  // Cổng TTĐT xã Bến Hiên chạy CMS14 (giống Nông Sơn), parser vanBanService.js
  // khớp trang https://benhien.danang.gov.vn/van-ban (kiểm tra 2026-12-12). Đặt
  // VAN_BAN_SOURCE_URL trong .env; để trống thì vanBanService tự bỏ qua đồng bộ.
  vanBanSourceUrl: process.env.VAN_BAN_SOURCE_URL || "",

  // ===== Tin tức (trang TTĐT xã) =====
  // Parser newsScrapeService.js viết cho CMS14 (kế thừa Nông Sơn), khớp cổng
  // https://benhien.danang.gov.vn (kiểm tra 2026-12-12; ngày đăng + trang chi tiết
  // kiểm tra 2026-12-21). Đặt NEWS_SOURCE_URL trong .env; để trống thì tự bỏ qua đồng bộ.
  newsSourceUrl: process.env.NEWS_SOURCE_URL || "",
  // Luồng tự động (tạo bài OA + gửi thẻ tin) chỉ nhận tin có ngày đăng trong N ngày
  // gần nhất — tin cũ hơn (kể cả tin cũ lần đầu mới cào được) không bao giờ tự gửi.
  newsAutoMaxAgeDays: Number(process.env.NEWS_AUTO_MAX_AGE_DAYS) > 0 ? Number(process.env.NEWS_AUTO_MAX_AGE_DAYS) : 3,

  // ===== Cổng góp ý 1022 (gopy.danang.gov.vn) — đồng bộ phản ánh sang hệ thống thành phố =====
  // Xác thực: HTTP Basic Auth. Bắt buộc User-Agent trình duyệt (WAF chặn UA lạ).
  // Thiếu baseUrl/username/password thì tính năng tự tắt (isConfigured=false).
  // TODO: chưa xác định Bến Hiên dùng tài khoản 1022 riêng hay dùng chung với
  // xã khác (xem docs/SETUP_CHECKLIST.md) — nếu dùng chung, phản ánh trên 1022
  // sẽ mang định danh tài khoản đó, chỉ phân biệt được qua nội dung/địa điểm.
  cgy1022: {
    baseUrl: process.env.CGY1022_BASE_URL || "",
    username: process.env.CGY1022_USERNAME || "",
    password: process.env.CGY1022_PASSWORD || "",
    gopyPath: process.env.CGY1022_GOPY_PATH || "/api/gopy",
    userId: process.env.CGY1022_USER_ID || "0",
    defaultEmail: process.env.CGY1022_DEFAULT_EMAIL || "gopy@benhien.dxvtech.vn",
    // QUAN TRỌNG: nguonGopY phải khớp CHÍNH XÁC giá trị đã đăng ký sẵn phía 1022
    // cho tài khoản đang dùng — gửi giá trị lạ → 404 "does not exist". Đã gặp
    // thật ở Thăng Điền/Đại Lộc và cả Trà Liên (thử "Góp ý Zalo" bị từ chối,
    // "Zalo" thì được — 2026-09-15), nên mặc định là "Zalo". Nếu Bến Hiên dùng
    // tài khoản 1022 riêng, xác nhận lại bằng scripts/probe-cgy1022.js.
    nguon: process.env.CGY1022_NGUON || "Zalo",
    // JSON map tên danh mục → linhVucId của 1022, VD: {"Môi trường": 4}
    linhVucMap: process.env.CGY1022_LINHVUC_MAP || "{}",
    linhVucDefault: process.env.CGY1022_LINHVUC_DEFAULT || "",
  },

  // ===== IOCTC (Tra cứu thủ tục hành chính / hồ sơ — tctthc.1022.vn) =====
  // Xác thực: POST /getToken (username/password) → Bearer token (cache 23h),
  // rồi GET /tra-cuu?ma_ho_so=... Thiếu baseUrl/username/password thì tự tắt.
  // TODO: chưa xác định Bến Hiên dùng tài khoản IOCTC riêng hay dùng chung với
  // xã khác (xem docs/SETUP_CHECKLIST.md).
  ioctc: {
    baseUrl: process.env.IOCTC_BASE_URL || "",
    username: process.env.IOCTC_USERNAME || "",
    password: process.env.IOCTC_PASSWORD || "",
  },

  // ===== Tự động đăng tin cào lên Zalo OA (Nội dung dạng Bài viết) =====
  // Dùng CHUNG token OA của zaloToken.js (KHÔNG tạo token store riêng — tránh
  // 2 nơi refresh đá nhau làm hỏng token production). Tắt mặc định; bật bằng
  // ZALO_ARTICLE_ENABLED=true trên VPS sau khi đã chạy backfill để không dồn
  // tin cũ lên OA. Tin tới người dân đi bằng "thẻ tin" (newsCardService, công tắc
  // ở AdminWeb) — KHÔNG phải broadcast; luồng TỰ gửi thẻ cũng chỉ chạy khi cờ này bật.
  zaloArticle: {
    enabled: (process.env.ZALO_ARTICLE_ENABLED || "false").toLowerCase() === "true",
    // Ảnh cover mặc định khi tin không có ảnh (Zalo Article bắt buộc có cover)
    defaultCover: process.env.ZALO_ARTICLE_DEFAULT_COVER || "",
    // Cờ RIÊNG cho bước broadcast (gửi bài đã tạo tới toàn bộ follower) — tách
    // khỏi "enabled" vì cần quyền Zalo khác + rủi ro cao hơn hẳn (không thể thu
    // hồi sau khi gửi). OA Bến Hiên dùng thẻ tin — để false.
    broadcastEnabled: (process.env.ZALO_BROADCAST_ENABLED || "false").toLowerCase() === "true",
  },
};
