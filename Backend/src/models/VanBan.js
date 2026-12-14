const mongoose = require("mongoose");

// Scraped from the xã portal's văn bản listing (config.vanBanSourceUrl, see
// services/vanBanService.js). Unlike Đại Lộc's 1022.vn source, such pages have no
// separate structured columns — document number/date may be embedded in the
// free-text title, so they're only best-effort extracted, not guaranteed.
const vanBanSchema = new mongoose.Schema({
  title: { type: String, required: true },
  detailUrl: { type: String, required: true, unique: true },
  soHieu: { type: String, default: "" }, // best-effort extracted, e.g. "2257/QĐ-UBND"
  ngayBanHanh: { type: Date, default: null }, // best-effort extracted
  category: {
    type: String,
    enum: ["quy-dinh", "chinh-sach", "thong-bao", "khac"],
    default: "khac",
  },
  source: { type: String, default: "" },
  crawledAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("VanBan", vanBanSchema);
