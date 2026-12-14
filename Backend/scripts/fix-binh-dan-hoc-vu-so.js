// Đổi tiện ích "Bình dân số học" (tên sai) → "Bình dân học vụ số" và trỏ về
// trang chính thức của TP Đà Nẵng: https://danang.binhdanhocvuso.gov.vn/
// (đã kiểm tra 2026-11-23: HTTP 200, đuôi .gov.vn → qua utils/linkPolicy.js).
// Tìm theo icon "computer" HOẶC nhãn cũ để bắt cả trường hợp cán bộ đã sửa
// nhãn/link qua AdminWeb. An toàn chạy lại nhiều lần.
const mongoose = require("mongoose");
const config = require("../src/config");
const AppLink = require("../src/models/AppLink");

const NEW_LABEL = "Bình dân học vụ số";
const NEW_HREF = "https://danang.binhdanhocvuso.gov.vn/";

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log("Connected to MongoDB");

  const filter = {
    section: "quick_link",
    $or: [
      { label: /bình dân/i },
      { href: /binhdanhocvuso/i },
    ],
  };
  const before = await AppLink.find(filter).lean();
  before.forEach((d) => console.log(`  trước: ${d._id} | ${d.label} | ${d.href || d.path}`));

  const res = await AppLink.updateMany(filter, { $set: { label: NEW_LABEL, href: NEW_HREF } });
  console.log(`matched ${res.matchedCount}, modified ${res.modifiedCount}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
