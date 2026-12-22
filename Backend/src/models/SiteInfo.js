const mongoose = require("mongoose");

// Singleton — 1 document chứa thông tin liên hệ UBND xã + nội dung OA/banner
// chuyển đổi số hiển thị ở trang chủ và trang Liên hệ.
const siteInfoSchema = new mongoose.Schema({
  contact: { type: mongoose.Schema.Types.Mixed, default: {} }, // { officeName, address, phone, hotline, email, website, workHours }
  zaloOA: { type: mongoose.Schema.Types.Mixed, default: {} }, // { name, description }
  digitalTransform: { type: mongoose.Schema.Types.Mixed, default: {} }, // { title, tags }
  // Nhận diện xã hiển thị trong MiniApp — MiniApp KHÔNG hardcode tên xã/tỉnh, mọi chuỗi đều đọc từ đây.
  // { appName, shortName, unitType ("xã"|"phường"), communeName, province, provinceShort, badge, mapUrl, logoUrl }
  branding: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Nội dung trang Dịch vụ: { eyebrow, heading, stats: [{ value, label }], steps: [string] }
  servicesGuide: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Trang /dieu-khoan-su-dung (Zalo bắt buộc khi duyệt bản phát hành): đầu mối tiếp nhận
  // yêu cầu về dữ liệu cá nhân — tách khỏi `contact` vì có thể là phòng/cán bộ phụ trách
  // chứ không phải liên hệ chung của UBND. { contactUnit, email, phone, updatedDate }
  privacy: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Ảnh banner Trang chủ MiniApp, tự chuyển theo đúng thứ tự mảng. Mỗi phần tử là
  // đường dẫn tương đối tới Backend ("/brand/hero/nen-2.jpg") hoặc URL đầy đủ.
  // Chưa đặt (undefined/rỗng) thì /api/public/site-info trả bộ mặc định
  // DEFAULT_HERO_PHOTOS bên dưới.
  heroPhotos: { type: [String], default: undefined },
  updatedAt: { type: Date, default: Date.now },
});

// Ảnh gốc ở docs/Images (không commit), bản thu nhỏ commit ở public/brand/hero.
const DEFAULT_HERO_PHOTOS = [
  "/brand/hero/nen-2.jpg",
  "/brand/hero/canh-1.jpg",
  "/brand/hero/nen-1.jpg",
  "/brand/hero/nen-3.jpg",
  "/brand/hero/nen-4.jpg",
  "/brand/hero/nen-5.jpg",
];

module.exports = mongoose.model("SiteInfo", siteInfoSchema);
module.exports.DEFAULT_HERO_PHOTOS = DEFAULT_HERO_PHOTOS;
