const express = require("express");
const config = require("../config");
const { isAllowedExternalUrl } = require("../utils/linkPolicy");
const catDienService = require("../services/catDienService");
const vanBanService = require("../services/vanBanService");
const hoSoService = require("../services/hoSoService");
const newsScrapeService = require("../services/newsScrapeService");
const TroCapSchedule = require("../models/TroCapSchedule");
const LichYTe = require("../models/LichYTe");
const Notice = require("../models/Notice");
const Village = require("../models/Village");
const DanSo = require("../models/DanSo");
const DuLich = require("../models/DuLich");
const VanHoa = require("../models/VanHoa");
const SiteInfo = require("../models/SiteInfo");
const ThuTucHanhChinh = require("../models/ThuTucHanhChinh");
const AppLink = require("../models/AppLink");
const { getChativeWidgetUrl } = require("../utils/chative");

const router = express.Router();

// ===== Tin tức (cào từ trang TTĐT xã, xem config.newsSourceUrl — tạm thời thay API chia sẻ tin) =====
router.get("/news", async (req, res) => {
  const items = await newsScrapeService.listNews(20);
  res.json({ items });
});

// ===== Tra cứu hồ sơ TTHC (IOCTC — tctthc.1022.vn) =====
router.get("/tra-cuu-ho-so", async (req, res) => {
  const maHoSo = (req.query.ma_ho_so || "").trim();
  if (!maHoSo) {
    return res.status(400).json({ error: "Vui lòng nhập mã hồ sơ" });
  }
  if (!hoSoService.isConfigured()) {
    return res.status(503).json({ error: "Chức năng tra cứu hồ sơ chưa được cấu hình" });
  }
  try {
    const dossiers = await hoSoService.searchDossier(maHoSo);
    res.json({ dossiers });
  } catch (err) {
    console.error("[IOCTC] Tra cứu hồ sơ thất bại:", err.message);
    res.status(502).json({ error: "Không tra cứu được hồ sơ lúc này. Vui lòng thử lại sau." });
  }
});

// ===== Lịch cắt điện =====
router.get("/lich-cup-dien", async (req, res) => {
  const { station, dateFrom, dateTo } = req.query;
  const items = await catDienService.getOutages({ station, dateFrom, dateTo });
  res.json({ items });
});

router.get("/lich-cup-dien/tram", async (req, res) => {
  const stations = await catDienService.listStations();
  const status = await catDienService.getSyncStatus();
  res.json({
    stations,
    lastSyncedAt: status?.lastRunAt || null,
    lastSyncCount: status?.lastCount ?? null,
  });
});

// VPS này không tới được cskh-api.cpc.vn (bị chặn ở tầng mạng). Một GitHub
// Actions cron job gọi EVN CPC từ hạ tầng GitHub rồi đẩy dữ liệu thô về đây,
// xác thực bằng secret dùng chung thay vì JWT (đây là máy gọi máy, không phải
// admin đăng nhập).
router.post("/lich-cup-dien/ingest", async (req, res) => {
  if (!config.evncpc.ingestSecret) {
    console.error("[CatDien] Ingest bị từ chối: LICH_CUP_DIEN_INGEST_SECRET chưa cấu hình trên Backend");
    return res.status(503).json({ error: "Ingest secret chưa được cấu hình" });
  }
  if (req.headers["x-ingest-secret"] !== config.evncpc.ingestSecret) {
    console.warn("[CatDien] Ingest bị từ chối: secret gửi lên không khớp");
    return res.status(401).json({ error: "Sai secret" });
  }
  const { items, subOrgCode } = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: "Thiếu mảng items" });
  }
  const count = await catDienService.ingestOutages(items, subOrgCode);
  res.json({ ok: true, count });
});

// ===== Văn bản - Chính sách =====
router.get("/van-ban", async (req, res) => {
  const { category, q, page } = req.query;
  const result = await vanBanService.listVanBan(category, q, page);
  res.json(result);
});

// ===== Thông báo trợ cấp xã hội =====
// Tra cứu theo tháng/năm — khớp với cách citizen tra cứu (chọn tháng, bấm tìm),
// không phải chỉ liệt kê "sắp tới" như trước.
router.get("/tro-cap", async (req, res) => {
  const now = new Date();
  const m = parseInt(req.query.thang) || now.getMonth() + 1;
  const y = parseInt(req.query.nam) || now.getFullYear();

  const from = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0, 0));
  const to = new Date(Date.UTC(y, m, 0, 16, 59, 59, 999));

  const items = await TroCapSchedule.find({ ngayChiTra: { $gte: from, $lte: to } })
    .sort({ ngayChiTra: 1 })
    .limit(200)
    .lean();
  res.json({ items });
});

// ===== Lịch y tế =====
// Tra cứu theo tháng/năm, cùng pattern với /tro-cap ở trên (dữ liệu nhập tay
// qua AdminWeb, không có nguồn đồng bộ tự động).
router.get("/lich-y-te", async (req, res) => {
  const now = new Date();
  const m = parseInt(req.query.thang) || now.getMonth() + 1;
  const y = parseInt(req.query.nam) || now.getFullYear();

  const from = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0, 0));
  const to = new Date(Date.UTC(y, m, 0, 16, 59, 59, 999));

  const items = await LichYTe.find({ ngayKham: { $gte: from, $lte: to } })
    .sort({ ngayKham: 1 })
    .limit(200)
    .lean();
  res.json({ items });
});

// ===== Thông báo khác =====
router.get("/thong-bao", async (req, res) => {
  const items = await Notice.find().sort({ createdAt: -1 }).limit(30).lean();
  res.json({ items });
});

// ===== Thôn xóm =====
router.get("/thon-xom", async (req, res) => {
  const items = await Village.find().sort({ thuTu: 1, ten: 1 }).lean();
  res.json({ items });
});

// ===== Danh mục thủ tục hành chính (xem trước, KHÁC tra cứu hồ sơ theo mã) =====
// Hỗ trợ ?q= để lọc theo tên/lĩnh vực — dùng chung cho trang danh mục và ô
// tìm kiếm ở Trang chủ.
router.get("/thu-tuc-hanh-chinh", async (req, res) => {
  const { q = "" } = req.query;
  const filter = {};
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ tenThuTuc: regex }, { linhVuc: regex }];
  }
  const items = await ThuTucHanhChinh.find(filter).sort({ order: 1, tenThuTuc: 1 }).lean();
  res.json({ items });
});

// ===== Icon/liên kết MiniApp (Tiện ích nhanh, Dịch vụ, Cổng dịch vụ công) =====
// ?section=quick_link | service | portal — xem AppLink.js để biết ý nghĩa.
router.get("/app-links", async (req, res) => {
  const { section } = req.query;
  const filter = {};
  if (section) filter.section = section;
  const items = await AppLink.find(filter).sort({ order: 1, label: 1 }).lean();
  // Chốt chặn thứ 2: dù dữ liệu cũ còn liên kết không hợp lệ, MiniApp cũng không nhận được.
  res.json({ items: items.filter((it) => !it.href || isAllowedExternalUrl(it.href)) });
});

// ===== Kỹ năng PCTT (infographic + video) — dữ liệu ở Backend/src/data/pctt-skills.json =====
// Nội dung nặng, ít đổi: nằm ở backend để MiniApp không phải build lại khi cập nhật.
// (Video phục vụ qua /media/pctt-videos/..., xem config.mediaDir.)
router.get("/pctt-skills", (req, res) => {
  res.json({ items: require("../data/pctt-skills.json") });
});

// ===== Dân số / Du lịch / Văn hóa (singleton content, sửa qua admin route) =====
router.get("/dan-so", async (req, res) => {
  const [doc, villages] = await Promise.all([
    DanSo.findOne().lean(),
    Village.find({}, { soHo: 1 }).lean(),
  ]);
  const out = doc || {};
  // Số thôn tự đếm theo danh sách AdminWeb → "Thôn xóm", để không lệch khi
  // thêm/xoá thôn. Ô "Số thôn" nhập tay chỉ dùng khi danh sách còn trống.
  if (villages.length) out.soThon = villages.length;
  // Số hộ: giữ số xã nhập tay; chưa nhập thì cộng từ các thôn — chỉ khi thôn
  // nào cũng có số hộ, cộng thiếu sẽ ra tổng sai.
  if (out.hoDan == null && villages.length && villages.every((v) => v.soHo != null)) {
    out.hoDan = villages.reduce((s, v) => s + v.soHo, 0);
  }
  res.json(out);
});

router.get("/du-lich", async (req, res) => {
  const doc = (await DuLich.findOne().lean()) || {};
  res.json(doc);
});

router.get("/van-hoa", async (req, res) => {
  const doc = (await VanHoa.findOne().lean()) || {};
  res.json(doc);
});

// MiniApp hỏi xem có chatbot Chative không (mục "Trợ lý Công dân số"): có thì
// nhúng trang /tro-ly-cong-dan, không thì dùng Trợ lý số AI nội bộ.
router.get("/chatbot", (req, res) => {
  res.json({ enabled: Boolean(getChativeWidgetUrl()), path: "/tro-ly-cong-dan" });
});

router.get("/site-info", async (req, res) => {
  const doc = (await SiteInfo.findOne().lean()) || {};
  const photos = (doc.heroPhotos || []).filter((u) => typeof u === "string" && u.trim());
  doc.heroPhotos = photos.length ? photos : SiteInfo.DEFAULT_HERO_PHOTOS;
  res.json(doc);
});

// ============================================================
// Dịch toạ độ GPS (nút "Lấy vị trí tự động" ở Phản ánh - Kiến nghị) thành địa
// chỉ đọc được, qua Nominatim (OpenStreetMap) — GỌI TỪ BACKEND, không phải từ
// MiniApp, vì WebView Zalo Mini App thật chỉ cho fetch tới domain đã khai báo
// (cùng lý do MiniApp không tự cào tin/gọi Nominatim trực tiếp được — xem
// comment đầu newsScrapeService.js). MiniApp chỉ cần gọi domain Backend đã
// khai báo sẵn.
//
// Địa chỉ dựng HOÀN TOÀN từ toạ độ thật của máy (số nhà, đường, thôn/khu phố,
// phường/xã, tỉnh/TP theo OSM) — KHÔNG ghép cứng tên xã Bến Hiên, vì người
// phản ánh có thể đang ở nơi khác. Không tra được thì trả 502 để MiniApp hiện
// toạ độ gốc cho người dân tự sửa, KHÔNG trả về một địa chỉ mặc định.
const ADDRESS_KEYS = [
  ["house_number", "road"],
  ["hamlet", "isolated_dwelling", "neighbourhood", "quarter", "residential"],
  ["village", "suburb", "city_district", "town"],
  ["municipality", "county", "city"],
  ["state", "province"],
];

function formatAddress(data = {}) {
  const a = data.address || {};
  const parts = [];
  const push = (v) => {
    const t = String(v || "").trim();
    if (t && !parts.some((p) => p.toLowerCase() === t.toLowerCase())) parts.push(t);
  };
  // Dòng đầu: "12 Đường ABC" (số nhà + đường) hoặc chỉ tên đường.
  const street = [a.house_number, a.road].filter(Boolean).join(" ");
  push(street);
  for (const group of ADDRESS_KEYS.slice(1)) {
    for (const key of group) push(a[key]);
  }
  if (parts.length) return parts.join(", ");
  // Không có thành phần chi tiết → dùng display_name, bỏ mã bưu chính + quốc gia.
  return String(data.display_name || "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x && !/^\d{5,6}$/.test(x) && !/^vi[eệ]t nam$/i.test(x))
    .join(", ");
}

// ===== Đổi token vị trí của zmp-sdk getLocation() thành toạ độ =====
// getLocation() chỉ trả `token`; toạ độ phải do server đổi qua Zalo Open API (cần
// access token người dùng + token vị trí + secret_key của app) — xem tài liệu getLocation.
// Không cấu hình ZALO_APP_SECRET thì trả 503 và MiniApp tự rơi về định vị của trình duyệt.
router.post("/zalo-location", async (req, res) => {
  const { accessToken, token } = req.body || {};
  if (!config.zalo.appSecret) {
    return res.status(503).json({ error: "Chưa cấu hình ZALO_APP_SECRET" });
  }
  if (!accessToken || !token) {
    return res.status(400).json({ error: "Thiếu accessToken hoặc token vị trí" });
  }
  try {
    const zres = await fetch("https://graph.zalo.me/v2.0/me/info", {
      headers: { access_token: String(accessToken), code: String(token), secret_key: config.zalo.appSecret },
      signal: AbortSignal.timeout(10000),
    });
    const data = await zres.json().catch(() => ({}));
    const lat = Number(data?.data?.latitude);
    const lng = Number(data?.data?.longitude);
    if (!zres.ok || (data.error && data.error !== 0) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      console.warn("[zalo-location] Zalo từ chối:", data?.message || `HTTP ${zres.status}`);
      return res.status(502).json({ error: "Không đổi được vị trí từ Zalo" });
    }
    res.json({ lat, lng });
  } catch (err) {
    console.error("[zalo-location]", err.message);
    res.status(502).json({ error: "Không đổi được vị trí từ Zalo" });
  }
});

router.get("/reverse-geocode", async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: "Thiếu hoặc sai toạ độ lat/lng" });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=vi&zoom=18&addressdetails=1`;
    const r = await fetch(url, {
      // TODO: thêm "(contact: <email UBND xã Bến Hiên>)" khi có email chính thức
      // — chính sách Nominatim khuyến nghị User-Agent kèm thông tin liên hệ.
      headers: { "User-Agent": "UBND-BenHien-GopY/1.0" },
      signal: AbortSignal.timeout(10000),
    });
    const data = await r.json().catch(() => ({}));
    const address = r.ok && !data.error ? formatAddress(data) : "";
    if (!address) {
      console.warn("[ReverseGeocode] Không có địa chỉ cho", lat, lng, data?.error || `HTTP ${r.status}`);
      return res.status(502).json({ error: "Không tra được địa chỉ từ toạ độ" });
    }
    res.json({ address });
  } catch (err) {
    console.warn("[ReverseGeocode] Lỗi:", err.message);
    res.status(502).json({ error: "Không tra được địa chỉ từ toạ độ" });
  }
});

module.exports = router;
