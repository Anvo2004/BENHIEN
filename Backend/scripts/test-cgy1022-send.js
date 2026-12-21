// ============================================================
// Gửi THỬ 1 phản ánh lên Cổng góp ý 1022 qua đúng luồng thật của MiniApp
// (tạo Feedback trong DB → syncFeedbackById → POST /api/gopy → đọc lại chi tiết).
//
//   node scripts/test-cgy1022-send.js          → CHỈ in payload sẽ gửi (không ghi gì)
//   node scripts/test-cgy1022-send.js --send   → tạo phản ánh thử + đẩy THẬT lên 1022
//
// ⚠️ gopy.danang.gov.vn là hệ CHÍNH THỨC của thành phố: bản gửi thử sẽ tới cán
//    bộ tiếp nhận thật. Tiêu đề/nội dung ghi rõ "[THỬ NGHIỆM]" để họ nhận ra.
//    Domain test trong tài liệu (cgy.greenglobal.com.vn/api) cần tài khoản
//    test riêng — nếu có, đổi CGY1022_BASE_URL sang đó để thử an toàn hơn.
// Yêu cầu .env: MONGO_URI, CGY1022_BASE_URL, CGY1022_USERNAME, CGY1022_PASSWORD
// ============================================================
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const config = require("../src/config");
const cgy = require("../src/services/cgy1022Service");
const Feedback = require("../src/models/Feedback");
const Category = require("../src/models/Category");
const { getSiteNames } = require("../src/services/siteNames");

const SEND = process.argv.includes("--send");

(async () => {
  if (SEND && !cgy.isConfigured()) {
    console.error("❌ Thiếu CGY1022_BASE_URL / USERNAME / PASSWORD trong Backend/.env");
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri);

  const category = await Category.findOne({ name: "Khác" }).lean();
  const draft = {
    userId: "test-cgy1022",
    displayName: "Thử nghiệm Bến Hiên Số",
    contact: "0900000000",
    title: "[THỬ NGHIỆM] Kiểm tra kết nối Mini App Bến Hiên Số",
    content:
      "[THỬ NGHIỆM] Phản ánh thử để kiểm tra kết nối Mini App Zalo \"Bến Hiên Số\" " +
      "(xã Bến Hiên) với Cổng góp ý 1022. Không cần xử lý.",
    location: { address: "UBND xã Bến Hiên, TP Đà Nẵng", lat: 0, lng: 0 },
    categoryId: category?._id,
    createdAt: new Date(),
  };

  console.log("Endpoint:", config.cgy1022.baseUrl + config.cgy1022.gopyPath);
  const preview = cgy.buildPayload({ ...draft, categoryId: category || null }, await getSiteNames());
  console.log("Payload:", JSON.stringify(preview, null, 2));

  if (!SEND) {
    console.log("\nℹ️  Chạy thử khô — chưa gửi gì. Thêm --send để gửi thật.");
    await mongoose.disconnect();
    return;
  }

  const { syncFeedbackById } = require("../src/services/cgy1022RetryService");
  const { createdAt, ...doc } = draft;
  const fb = await Feedback.create({
    ...doc,
    deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    note: "Phản ánh thử nghiệm kết nối 1022 (scripts/test-cgy1022-send.js)",
  });
  console.log("\nĐã tạo Feedback", String(fb._id));

  const r = await syncFeedbackById(fb._id);
  console.log("Kết quả đẩy:", r);

  if (r.ok && r.gopyId) {
    try {
      const detail = await cgy.getFeedbackDetail(r.gopyId);
      const d = detail?.data || detail;
      console.log(
        `✅ Đọc lại từ 1022: id=${d?.id} | ${d?.tieuDe} | tình trạng=${d?.maTinhTrangXuLy || d?.tinhTrangXuLy || "?"}`
      );
    } catch (err) {
      console.warn("⚠️  Đẩy OK nhưng đọc lại chi tiết lỗi:", err.message);
    }
  }
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error("❌", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
