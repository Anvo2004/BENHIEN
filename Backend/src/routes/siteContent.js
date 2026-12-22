const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const DanSo = require("../models/DanSo");
const DuLich = require("../models/DuLich");
const VanHoa = require("../models/VanHoa");
const SiteInfo = require("../models/SiteInfo");
const { requireRole } = require("../middleware/auth");
const siteNames = require("../services/siteNames");

const router = express.Router();

const WRITE_ROLES = ["superadmin", "dept_leader", "officer"];

// Mỗi mục dưới đây là singleton (chỉ 1 document) — sửa bằng cách PUT nguyên
// object mới đè lên document hiện có (upsert), không có :id vì chỉ có 1 bản ghi.
function singletonRoutes(path, Model) {
  router.get(path, async (req, res) => {
    const doc = (await Model.findOne().lean()) || {};
    res.json(doc);
  });

  router.put(path, requireRole(...WRITE_ROLES), async (req, res) => {
    const { _id, ...body } = req.body;
    if (Model === SiteInfo) delete body.heroPhotos; // chỉ sửa qua /site-info/hero-photos
    const doc = await Model.findOneAndUpdate(
      {},
      { ...body, updatedAt: new Date() },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    // Tên xã/cơ quan dùng trong tin Zalo, bài OA, payload 1022... đọc từ SiteInfo
    // qua cache — làm mới ngay để thay đổi có hiệu lực không cần restart.
    if (Model === SiteInfo) siteNames.invalidate();
    res.json(doc);
  });
}

singletonRoutes("/dan-so", DanSo);
singletonRoutes("/du-lich", DuLich);
singletonRoutes("/van-hoa", VanHoa);
singletonRoutes("/site-info", SiteInfo);

// ============================================================
// Ảnh banner Trang chủ MiniApp (SiteInfo.heroPhotos) — tách khỏi PUT /site-info
// để nút "Lưu thay đổi" của trang Nội dung MiniApp không ghi đè danh sách ảnh.
// Ảnh cán bộ tải lên lưu ở public/images/hero (gitignore, nằm lại trên VPS qua
// các lần deploy), phục vụ qua static /images. Ảnh mặc định ở public/brand/hero
// (commit trong git). AdminWeb đã thu nhỏ ảnh trước khi gửi.
const HERO_DIR = path.join(__dirname, "../../public/images/hero");
const HERO_URL_PREFIX = "/images/hero/";
const HERO_MAX = 12;
const HERO_TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

const isHeroPath = (u) =>
  typeof u === "string" &&
  /^\/(brand|images)\/hero\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(u) &&
  !u.includes("..");

// Kiểm tra chữ ký file thật (không tin mimetype trình duyệt gửi lên).
function sniffImage(file) {
  const fd = fs.openSync(file, "r");
  const b = Buffer.alloc(12);
  fs.readSync(fd, b, 0, 12, 0);
  fs.closeSync(fd);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return "";
}

async function heroState() {
  const doc = (await SiteInfo.findOne().select("heroPhotos").lean()) || {};
  const own = (doc.heroPhotos || []).filter((u) => typeof u === "string" && u.trim());
  return {
    photos: own.length ? own : SiteInfo.DEFAULT_HERO_PHOTOS,
    isDefault: !own.length,
    defaults: SiteInfo.DEFAULT_HERO_PHOTOS,
    max: HERO_MAX,
  };
}

router.get("/site-info/hero-photos", async (req, res) => {
  res.json(await heroState());
});

const heroUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => {
      fs.mkdirSync(HERO_DIR, { recursive: true });
      cb(null, HERO_DIR);
    },
    // Đuôi file lấy theo loại ảnh, KHÔNG theo tên gốc (tránh .html/.svg được phục vụ tĩnh).
    filename: (_, file, cb) =>
      cb(null, `hero_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${HERO_TYPES[file.mimetype] || ".jpg"}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_, file, cb) =>
    HERO_TYPES[file.mimetype] ? cb(null, true) : cb(new Error("Chỉ nhận ảnh JPG, PNG hoặc WEBP")),
}).single("image");

router.post("/site-info/hero-photos/upload", requireRole(...WRITE_ROLES), (req, res) => {
  heroUpload(req, res, (err) => {
    if (err) {
      const msg = err.code === "LIMIT_FILE_SIZE" ? "Ảnh quá lớn (tối đa 8MB)" : err.message;
      return res.status(400).json({ error: msg });
    }
    if (!req.file) return res.status(400).json({ error: "Chưa chọn ảnh" });
    const real = sniffImage(req.file.path);
    if (!real || HERO_TYPES[real] !== path.extname(req.file.filename)) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: "File không phải ảnh JPG, PNG hoặc WEBP hợp lệ" });
    }
    res.json({ url: HERO_URL_PREFIX + req.file.filename });
  });
});

// Ghi danh sách ảnh theo đúng thứ tự hiển thị. Mảng rỗng = dùng lại bộ mặc định.
router.put("/site-info/hero-photos", requireRole(...WRITE_ROLES), async (req, res) => {
  const list = req.body?.photos;
  if (!Array.isArray(list)) return res.status(400).json({ error: "Thiếu danh sách ảnh" });
  const photos = [...new Set(list.map((u) => String(u || "").trim()).filter(Boolean))];
  if (photos.length > HERO_MAX) return res.status(400).json({ error: `Tối đa ${HERO_MAX} ảnh` });
  const bad = photos.find((u) => !isHeroPath(u));
  if (bad) return res.status(400).json({ error: `Đường dẫn ảnh không hợp lệ: ${bad}` });
  const missing = photos.find((u) => !fs.existsSync(path.join(__dirname, "../../public", u)));
  if (missing) return res.status(400).json({ error: `Không tìm thấy ảnh trên máy chủ: ${missing}` });

  await SiteInfo.findOneAndUpdate(
    {},
    photos.length ? { $set: { heroPhotos: photos, updatedAt: new Date() } } : { $unset: { heroPhotos: 1 }, $set: { updatedAt: new Date() } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  // Dọn ảnh đã tải lên nhưng không còn dùng (chừa ảnh mới tải < 1 giờ — có thể ai đó đang soạn dở).
  try {
    const keep = new Set(photos.filter((u) => u.startsWith(HERO_URL_PREFIX)).map((u) => u.slice(HERO_URL_PREFIX.length)));
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const f of fs.existsSync(HERO_DIR) ? fs.readdirSync(HERO_DIR) : []) {
      const full = path.join(HERO_DIR, f);
      if (!keep.has(f) && fs.statSync(full).mtimeMs < cutoff) fs.unlinkSync(full);
    }
  } catch (e) {
    console.warn("[hero-photos] dọn ảnh cũ lỗi:", e.message);
  }

  res.json(await heroState());
});

module.exports = router;
