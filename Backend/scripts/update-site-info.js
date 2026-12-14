// Cập nhật (không bỏ qua như seed) số liệu dân số + thông tin liên hệ của xã từ
// hằng số trong seed-site-content.js — dùng khi bổ sung số liệu thật vào DB đã
// seed. Chỉ $set các field có giá trị (không xoá field cán bộ đã sửa tay ở
// AdminWeb khi hằng số để rỗng/null). Usage: node scripts/update-site-info.js
const mongoose = require("mongoose");
const config = require("../src/config");
const DanSo = require("../src/models/DanSo");
const SiteInfo = require("../src/models/SiteInfo");
const { DAN_SO, SITE_INFO } = require("./seed-site-content");

const filled = (obj, prefix) =>
  Object.fromEntries(
    Object.entries(obj)
      .filter(([, v]) => v !== null && v !== "" && v !== undefined)
      .map(([k, v]) => [`${prefix}.${k}`, v])
  );

async function main() {
  await mongoose.connect(config.mongoUri);
  // filled() thêm tiền tố "<prefix>." — bỏ tiền tố để $set field gốc của DanSo.
  const ds = Object.fromEntries(Object.entries(filled(DAN_SO, "x")).map(([k, v]) => [k.slice(2), v]));
  await DanSo.findOneAndUpdate({}, { $set: { ...ds, updatedAt: new Date() } }, { upsert: true });
  await SiteInfo.findOneAndUpdate(
    {},
    {
      $set: {
        ...filled(SITE_INFO.contact, "contact"),
        ...filled(SITE_INFO.zaloOA || {}, "zaloOA"),
        ...filled(SITE_INFO.branding || {}, "branding"),
        ...(SITE_INFO.servicesGuide ? { servicesGuide: SITE_INFO.servicesGuide } : {}),
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );
  console.log("DanSo:", ds);
  console.log("SiteInfo.contact:", filled(SITE_INFO.contact, "contact"));
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
