const SiteInfo = require("../models/SiteInfo");

// ============================================================
// Nhận diện xã cho các chuỗi Backend gửi ra ngoài (tin Zalo cho dân, bài OA,
// payload Cổng góp ý 1022, trang Điều khoản, Trợ lý AI...). Đọc từ SiteInfo —
// cùng nguồn AdminWeb → "Nội dung MiniApp" sửa — để đổi tên/địa chỉ/website
// chỉ cần cập nhật ở AdminWeb, KHÔNG hardcode tên xã trong code.
// Cache ngắn để không query Mongo mỗi tin nhắn; route PUT /api/site-info gọi
// invalidate() nên thay đổi có hiệu lực ngay. Thiếu dữ liệu → chuỗi trung tính
// ("UBND xã", "Người dân") thay vì tên xã cũ/sai.
// ============================================================

const TTL_MS = 5 * 60 * 1000;
let cache = null;
let cachedAt = 0;

function derive(info) {
  const b = info?.branding || {};
  const c = info?.contact || {};
  const unit = (b.unitType || "xã").trim();
  const name = (b.communeName || "").trim();
  const phrase = name ? `${unit} ${name}` : ""; // "xã Bến Hiên"
  const office = (c.officeName || "").trim() || (phrase ? `UBND ${phrase}` : `UBND ${unit}`);
  const province = (b.province || "").trim(); // "Thành phố Đà Nẵng"
  const provinceShort = (b.provinceShort || "").trim(); // "Đà Nẵng"
  const place = [phrase, provinceShort].filter(Boolean).join(", "); // "xã Bến Hiên, Đà Nẵng"
  return {
    appName: (b.appName || "").trim(),
    communeName: name,
    unitType: unit,
    phrase,
    office,
    province,
    provinceShort,
    place,
    address: (c.address || "").trim(),
    phone: (c.phone || c.hotline || "").trim(),
    email: (c.email || "").trim(),
    website: (c.website || "").trim(),
  };
}

async function getSiteNames() {
  if (cache && Date.now() - cachedAt < TTL_MS) return cache;
  try {
    const info = await SiteInfo.findOne().lean();
    cache = derive(info);
    cachedAt = Date.now();
  } catch (err) {
    console.error("[siteNames] đọc SiteInfo lỗi:", err.message);
    if (!cache) return derive(null); // không cache bản rỗng — lần sau thử lại
  }
  return cache;
}

function invalidate() {
  cache = null;
  cachedAt = 0;
}

module.exports = { getSiteNames, invalidate, derive };
