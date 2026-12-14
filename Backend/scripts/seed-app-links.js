// Di chuyển nội dung đang hardcode ở MiniApp/src/data/quick-links.js và
// services.js sang MongoDB (collection AppLink) để cán bộ xã sửa icon/link
// qua AdminWeb mà không cần build lại MiniApp. Chạy 1 lần khi triển khai
// tính năng này; an toàn để chạy lại (bỏ qua section nào đã có dữ liệu).
const mongoose = require("mongoose");
const config = require("../src/config");
const AppLink = require("../src/models/AppLink");

// Sao y nguyên nội dung hiện có trong MiniApp/src/data/quick-links.js —
// KHÔNG đổi icon/label/link, chỉ đổi nơi lưu trữ.
const QUICK_LINKS = [
  { icon: "storm", color: "c", label: "Phòng chống thiên tai", path: "/phong-chong-thien-tai" },
  { icon: "campaign", color: "b", label: "Phản ánh của tôi", path: "/phan-anh-cua-toi" },
  // TODO: kiểm tra bando.danang.gov.vn lọc đúng địa giới khi ?ward=Bến Hiên
  { icon: "map", color: "c", label: "Bản đồ", href: "https://bando.danang.gov.vn/?ward=B%E1%BA%BFn%20Hi%C3%AAn" },
  { icon: "storefront", color: "o", label: "Đăng ký hộ kinh doanh", href: "https://hokinhdoanh.dkkd.gov.vn/" },
  { icon: "theater_comedy", color: "p", label: "Văn hóa", path: "/van-hoa" },
  { icon: "travel_explore", color: "a", label: "Du lịch", path: "/du-lich" },
  { icon: "groups", color: "b", label: "Dân số", path: "/dan-so" },
  { icon: "vaccines", color: "g", label: "Lịch y tế", path: "/lich-y-te" },
  { icon: "rate_review", color: "o", label: "Góp ý", path: "/phan-anh" },
  { icon: "holiday_village", color: "g", label: "Thôn xóm", path: "/thon-xom" },
  { icon: "call", color: "p", label: "Liên hệ", path: "/lien-he" },
  { icon: "qr_code_2", color: "n", label: "Tạo QR bài viết", href: "https://qrcode.danangportal.gov.vn/Home/CreateQRCode" },
  // Đã kiểm tra 2026-11-23: mở được (HTTP 200), trang "Bình dân học vụ số" của TP Đà Nẵng.
  { icon: "computer", color: "c", label: "Bình dân học vụ số", href: "https://danang.binhdanhocvuso.gov.vn/" },
  // 2 link dưới đây dùng thẳng URL đích (Trà Liên ban đầu seed link rút gọn
  // share.google rồi phải sửa lại bằng scripts/fix-app-link-urls.js — domain
  // không phải .gov.vn dễ bị Zalo từ chối kiểm duyệt).
  { icon: "star", color: "a", label: "Khảo sát hài lòng", href: "https://khaosathailong.danang.gov.vn/" },
  // Link đích đã kiểm tra mở được (2026-09-29): dichvucong.danang.gov.vn = "Cổng Dịch vụ công" TP Đà Nẵng;
  // hokinhdoanh.dkkd.gov.vn = đăng ký hộ kinh doanh (từ Cổng đăng ký doanh nghiệp quốc gia).
  // TODO: nếu có link đặt lịch hẹn giờ trực tiếp thì thay href của mục "Hẹn giờ Cổng DVC" qua AdminWeb.
  { icon: "schedule", color: "b", label: "Hẹn giờ Cổng DVC", href: "https://dichvucong.danang.gov.vn" },
  { icon: "account_balance", color: "v", label: "Dịch vụ công", path: "/dich-vu" },
  // Cổng dịch vụ dữ liệu TP Đà Nẵng: dùng địa chỉ .gov.vn (opendata.danang.gov.vn — cùng máy chủ,
  // cùng nội dung với congdulieu.vn, chứng chỉ của Sở TT&TT Đà Nẵng). congdulieu.vn bị Zalo từ chối
  // kiểm duyệt 13/10/2026 vì không phải .gov.vn.
  { icon: "public", color: "v", label: "Cổng dữ liệu", href: "https://opendata.danang.gov.vn/" },
  // DaNang AI (Tổng đài 1022, Trung tâm IOC Đà Nẵng vận hành) — 1022.vn không phải .gov.vn nên API
  // TỰ ẨN mục này cho tới khi thêm "1022.vn" vào ALLOWED_LINK_DOMAINS (chỉ làm sau khi Zalo chấp
  // nhận 1022.vn là tên miền do CQNN đăng ký). Xem utils/linkPolicy.js.
  { icon: "auto_awesome", color: "p", label: "DaNang AI", href: "https://danangai.1022.vn/" },
  // Trang tra cứu hồ sơ của Cổng DVC quốc gia (kiểm tra 2026-12-14: HTTP 200).
  { icon: "search", color: "b", label: "Tra cứu hồ sơ", href: "https://vpcp.dichvucong.gov.vn/p/home/dvc-tra-cuu-ho-so.html" },
  { icon: "description", color: "g", label: "Danh mục TTHC", path: "/thu-tuc-hanh-chinh" },
];

// Sao y nguyên MiniApp/src/data/services.js — SERVICES (section=service)
const SERVICES = [
  { icon: "campaign", color: "o", label: "Phản ánh - Kiến nghị", type: "online", path: "/phan-anh" },
  { icon: "folder_open", color: "b", label: "Tra cứu hồ sơ TTHC", type: "online", href: "https://vpcp.dichvucong.gov.vn/p/home/dvc-tra-cuu-ho-so.html" },
  { icon: "description", color: "a", label: "Văn bản - Chính sách", type: "online", path: "/van-ban" },
  { icon: "bolt", color: "v", label: "Lịch cắt điện", type: "online", path: "/lich-cup-dien" },
  { icon: "vaccines", color: "g", label: "Lịch y tế - Tiêm chủng", type: "online", path: "/lich-y-te" },
  { icon: "volunteer_activism", color: "p", label: "Thông báo trợ cấp", type: "online", path: "/thong-bao" },
  { icon: "storm", color: "c", label: "Phòng chống thiên tai", type: "offline", path: "/phong-chong-thien-tai" },
];

// Sao y nguyên SERVICE_PORTAL_LINKS (section=portal)
const PORTAL_LINKS = [
  {
    icon: "smart_toy",
    color: "v",
    label: "Trợ lý Công dân số",
    description: "Hỏi đáp thủ tục hành chính bằng AI",
    badge: "Đang hoàn thiện",
    path: "/tro-ly-so",
  },
  {
    icon: "account_balance",
    color: "b",
    label: "Cổng DVCQG",
    description: "Cổng Dịch vụ công Quốc gia",
    href: "https://dichvucong.gov.vn",
  },
  {
    icon: "badge",
    color: "g",
    label: "VNeID",
    description: "Định danh điện tử quốc gia",
    href: "https://vneid.gov.vn",
  },
  {
    icon: "language",
    color: "c",
    label: "UBND xã",
    description: "Trang thông tin điện tử xã Bến Hiên",
    // Đã kiểm tra 2026-12-12: tiêu đề trang "Trang TTĐT xã Bến Hiên - Thành phố Đà Nẵng"
    href: "https://benhien.danang.gov.vn",
  },
];

// Menu trang "Phòng chống thiên tai" (section=pctt). Mục không có path/href hiện thông báo
// "đang hoàn thiện". `icon` ở section này là emoji. "Bản đồ mưa ngập" tạm ẩn vì trang nhúng
// của công ty tư nhân (không phải .gov.vn) bị Zalo từ chối kiểm duyệt.
const PCTT_LINKS = [
  { icon: "🆘", label: "SOS" },
  { icon: "📞", label: "Danh bạ điện thoại PCTT" },
  { icon: "🎓", label: "Kỹ năng PCTT", path: "/pctt-ky-nang" },
  { icon: "🗺️", label: "Bản đồ số", href: "https://bando.danang.gov.vn/" },
];

async function seedSection(section, items) {
  const count = await AppLink.countDocuments({ section });
  if (count > 0) {
    console.log(`[${section}] đã có ${count} bản ghi, bỏ qua.`);
    return;
  }
  await AppLink.insertMany(
    items.map((it, i) => ({ ...it, section, order: i + 1 }))
  );
  console.log(`[${section}] đã seed ${items.length} bản ghi.`);
}

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log("Connected to MongoDB");

  await seedSection("quick_link", QUICK_LINKS);
  await seedSection("service", SERVICES);
  await seedSection("portal", PORTAL_LINKS);
  await seedSection("pctt", PCTT_LINKS);

  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { QUICK_LINKS, SERVICES, PORTAL_LINKS, PCTT_LINKS };
