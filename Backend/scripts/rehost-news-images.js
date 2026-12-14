// Tải về host riêng ảnh của MỌI tin còn trỏ thẳng cổng xã (bị trình duyệt/WebView chặn
// bằng ERR_BLOCKED_BY_ORB). syncNews() chỉ xử lý tin còn nằm trong trang danh sách —
// script này quét cả tin cũ trong DB. CHẠY TRÊN VPS (ảnh ghi vào Backend/public/images
// và URL trỏ về PUBLIC_URL); chạy ở máy dev sẽ tạo URL trỏ tới file không tồn tại trên VPS.
// Usage: node scripts/rehost-news-images.js
const mongoose = require("mongoose");
const config = require("../src/config");
const News = require("../src/models/News");
const { rehostImage, isSourceImage } = require("../src/services/newsScrapeService");

(async () => {
  await mongoose.connect(config.mongoUri);
  const items = await News.find({ imageUrl: /benhien\.danang\.gov\.vn/i }).select("_id nid imageUrl");
  let ok = 0;
  for (const n of items) {
    if (!isSourceImage(n.imageUrl)) continue;
    const hosted = await rehostImage(n.imageUrl);
    if (hosted) {
      await News.updateOne({ _id: n._id }, { $set: { imageUrl: hosted } });
      ok++;
    } else {
      // Ảnh nguồn đã mất/quá lớn: bỏ URL hỏng để MiniApp hiện khung trống thay vì ảnh vỡ.
      await News.updateOne({ _id: n._id }, { $set: { imageUrl: "" } });
    }
  }
  console.log(`Quét ${items.length} tin, tải về ${ok} ảnh.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
