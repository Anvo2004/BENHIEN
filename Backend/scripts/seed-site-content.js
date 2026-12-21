// Seeds the Village/DanSo/DuLich/VanHoa/SiteInfo collections with the content
// that used to live in MiniApp/src/data/*.js before those pages moved to
// fetching from the DB. Safe to re-run — skips any collection that already
// has data, so this is the source of truth for reconstructing this content on
// a fresh DB (e.g. disaster recovery, a new environment) instead of it only
// existing wherever it was manually seeded. Usage: node scripts/seed-site-content.js
//
// Dự án được fork từ MINIAPP_NONGSON (2026-12-12) — toàn bộ nội dung của Nông
// Sơn (dân số, địa chỉ trụ sở, SĐT, công an xã, OA ID, xã cũ trước sáp nhập...)
// đã XOÁ vì sai xã. Các mục dưới đây để trống/null tới khi có số liệu thật của
// xã Bến Hiên (nguồn chính thức: https://benhien.danang.gov.vn hoặc UBND xã cung
// cấp) — KHÔNG suy đoán. Xem docs/SETUP_CHECKLIST.md mục "Nội dung".
const mongoose = require("mongoose");
const config = require("../src/config");
const Village = require("../src/models/Village");
const DanSo = require("../src/models/DanSo");
const DuLich = require("../src/models/DuLich");
const VanHoa = require("../src/models/VanHoa");
const SiteInfo = require("../src/models/SiteInfo");

// Danh sách thôn do xã cung cấp (2026-12-20). TODO: bổ sung tên bí thư/thôn
// trưởng/mặt trận, số hộ, dân số khi có số liệu thật — không suy đoán.
// Mẫu 1 phần tử: { ten, biThu, thonTruong, matTran, soHo, danSo }
const VILLAGES = [
  { ten: "Thôn Mà Cooih" },
  { ten: "Thôn CutChrun" },
  { ten: "Thôn Kà Dăng" },
  { ten: "Thôn Cột Buồm" },
];

// TODO: số liệu thật của xã Bến Hiên. Để null (không phải 0) để MiniApp hiện
// "—" thay vì số 0 sai. Gợi ý nguồn: Bản đồ số TP Đà Nẵng (bando.danang.gov.vn,
// ward=Bến Hiên) — Nông Sơn lấy tổng dân số + diện tích từ đó.
const DAN_SO = {
  tongDanSo: null,
  dienTichKm2: null,
  soThon: null,
  hoDan: null,
  gioiTinh: null,
  doTuoi: null,
};

// TODO: nội dung du lịch thật của xã Bến Hiên. Cấu trúc mỗi mục:
//   diemNoiBat:   { id, icon, title, subtitle, image? }
//   diemThamQuan: { id, title, desc, address, image?, link? }
const DU_LICH = {
  title: "Du lịch - Danh thắng",
  subtitle: "",
  diemNoiBat: [],
  diemThamQuan: [],
};

// TODO: nội dung văn hóa thật của xã Bến Hiên. Cấu trúc mỗi mục:
//   hoatDong:   { id, icon, title, desc, image? }
//   diSan:      { id, icon, title, subtitle, image? }
//   diemNoiBat: { id, icon, name }
//   tinTuc:     { id, tag, date, title, summary, source, image?, link? }
const VAN_HOA = {
  title: "Văn hóa - Nghệ thuật",
  subtitle: "",
  hoatDong: [],
  diSan: [],
  diemNoiBat: [],
  tinTuc: [],
};

// Website đã xác nhận (tiêu đề trang: "Trang TTĐT xã Bến Hiên - Thành phố Đà
// Nẵng", kiểm tra 2026-12-12). TODO: địa chỉ trụ sở, SĐT/hotline, email, giờ
// làm việc, xã cũ trước sáp nhập — lấy từ trang "Giới thiệu" chính thức hoặc
// UBND xã cung cấp. Có thể thêm `hotline2`, `chairman: { name, title, phone }`,
// `policeStation: { name, address, phone }` nếu có dữ liệu (MiniApp tự ẩn mục trống).
const SITE_INFO = {
  contact: {
    officeName: "UBND xã Bến Hiên",
    address: "", // TODO
    phone: "", // TODO
    hotline: "", // TODO
    email: "",
    website: "benhien.danang.gov.vn",
    workHours: "",
    sapXepTu: "", // TODO: các xã/thị trấn cũ hợp thành xã Bến Hiên
  },
  branding: {
    // Tên đăng ký trên Zalo Mini App Console (CV 58/CV-VHXH ngày 14/12/2026).
    appName: "Bến Hiên Số",
    shortName: "Bến Hiên kết nối số",
    unitType: "xã",
    communeName: "Bến Hiên",
    province: "Thành phố Đà Nẵng", // xác nhận từ tiêu đề benhien.danang.gov.vn (2026-12-12)
    provinceShort: "Đà Nẵng",
    badge: "Chính quyền số",
    // TODO: kiểm chứng ?ward=Bến Hiên hiện đúng bảng thông tin xã trên Bản đồ số Đà Nẵng.
    mapUrl: "https://bando.danang.gov.vn/?ward=B%E1%BA%BFn%20Hi%C3%AAn",
    logoUrl: "", // để trống = dùng logo đóng gói sẵn trong MiniApp
  },
  servicesGuide: {
    eyebrow: "Mức độ 4 · Nộp hồ sơ 24/7",
    heading: "Dịch vụ công trực tuyến",
    stats: [
      { value: "100%", label: "Mức độ 4" },
      { value: "24/7", label: "Trực tuyến" },
    ],
    steps: [
      "Chọn dịch vụ cần thực hiện bên dưới",
      "Đăng nhập bằng tài khoản VNeID hoặc CCCD",
      "Điền thông tin và nộp hồ sơ trực tuyến",
      "Nhận kết quả qua bưu điện hoặc tải về",
    ],
  },
  zaloOA: {
    // OA "Thông tin xã Bến Hiên Tp Đà Nẵng" — theo CV 58/CV-VHXH ngày 14/12/2026
    // (trùng sender.id trong webhook).
    id: "962624301454833536",
    name: "Thông tin xã Bến Hiên Tp Đà Nẵng",
    description: "Nhận thông báo, tin tức mới nhất từ chính quyền.",
  },
  digitalTransform: {
    href: "https://benhien.danang.gov.vn/tin-tuc-su-kien/chuyen-%C4%91oi-so",
    title: "Chuyển đổi số xã Bến Hiên",
    tags: ["Chính quyền số", "Kinh tế số", "Xã hội số"],
  },
  // Trang /dieu-khoan-su-dung — đầu mối theo CV 58/CV-VHXH ngày 14/12/2026 (Phòng VH-XH xã).
  privacy: {
    contactUnit: "Phòng Văn hóa - Xã hội xã Bến Hiên",
    email: "bacal@danang.gov.vn",
    phone: "0397 707 271",
    updatedDate: "14/12/2026",
  },
};

module.exports = { VILLAGES, DAN_SO, DU_LICH, VAN_HOA, SITE_INFO };

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log("Connected to MongoDB");

  const villageCount = await Village.countDocuments();
  if (villageCount === 0) {
    await Village.insertMany(VILLAGES.map((v, i) => ({ ...v, thuTu: i + 1 })));
    console.log(`Seeded ${VILLAGES.length} villages.`);
  } else {
    console.log(`Village collection already has ${villageCount} documents, skipping.`);
  }

  for (const [name, Model, data] of [
    ["DanSo", DanSo, DAN_SO],
    ["DuLich", DuLich, DU_LICH],
    ["VanHoa", VanHoa, VAN_HOA],
    ["SiteInfo", SiteInfo, SITE_INFO],
  ]) {
    const existing = await Model.findOne();
    if (existing) {
      console.log(`${name} already has a document, skipping.`);
    } else {
      await Model.create(data);
      console.log(`Seeded ${name}.`);
    }
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
