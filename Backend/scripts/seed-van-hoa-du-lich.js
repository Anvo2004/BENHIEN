// Nạp nội dung trang Văn hóa + Du lịch của MiniApp từ scripts/data/van-hoa-du-lich.json
// — tổng hợp từ bài THẬT trên Cổng TTĐT xã (mỗi mục có link bài gốc). Trang Giới
// thiệu của cổng chỉ có thông tin hành chính, chưa có mục di tích/danh thắng, nên
// KHÔNG bịa địa danh: chỉ dùng thông tin có trong các bài tin (văn hóa Cơ Tu, nhà
// gươl thôn Mà Cooih, bòn bon...). Ảnh đã thu nhỏ nằm ở public/brand/van-hoa-du-lich
// (Backend phục vụ ở /brand); trường image trong JSON là đường dẫn tương đối, ở đây
// ghép với PUBLIC_URL.
//
// Sau khi nạp, cán bộ sửa tiếp qua AdminWeb → "Nội dung MiniApp" (Trang Văn hóa /
// Trang Du lịch). Chạy lại script này sẽ GHI ĐÈ các danh sách bằng bản trong JSON.
// Usage: node scripts/seed-van-hoa-du-lich.js
const path = require("path");
const mongoose = require("mongoose");
const config = require("../src/config");
const VanHoa = require("../src/models/VanHoa");
const DuLich = require("../src/models/DuLich");

const data = require(path.join(__dirname, "data", "van-hoa-du-lich.json"));

const base = String(config.publicUrl || "").replace(/\/+$/, "");
const withImageUrl = (items) =>
  (items || []).map((it) => ({
    ...it,
    image: it.image && it.image.startsWith("/") ? `${base}${it.image}` : it.image || "",
  }));

function build(doc, listKeys) {
  const out = { title: doc.title, subtitle: doc.subtitle };
  for (const k of listKeys) out[k] = withImageUrl(doc[k]);
  return out;
}

async function main() {
  if (!base) throw new Error("Thiếu PUBLIC_URL — không ghép được link ảnh.");
  await mongoose.connect(config.mongoUri);

  const vanHoa = build(data.vanHoa, ["hoatDong", "diSan", "diemNoiBat", "tinTuc"]);
  const duLich = build(data.duLich, ["diemNoiBat", "diemThamQuan"]);

  await VanHoa.findOneAndUpdate({}, { $set: { ...vanHoa, updatedAt: new Date() } }, { upsert: true });
  await DuLich.findOneAndUpdate({}, { $set: { ...duLich, updatedAt: new Date() } }, { upsert: true });

  console.log(
    `VanHoa: ${vanHoa.hoatDong.length} hoạt động, ${vanHoa.diSan.length} di sản - truyền thống, ` +
      `${vanHoa.diemNoiBat.length} điểm nổi bật, ${vanHoa.tinTuc.length} tin.`
  );
  console.log(`DuLich: ${duLich.diemNoiBat.length} nổi bật, ${duLich.diemThamQuan.length} điểm tham quan.`);
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { data, build };
