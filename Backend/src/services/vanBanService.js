const config = require("../config");
const VanBan = require("../models/VanBan");
const { getSiteNames } = require("./siteNames");

// ============================================================
// Cào "Văn bản địa phương" từ cổng TTĐT xã Bến Hiên (config.vanBanSourceUrl,
// vd. https://benhien.danang.gov.vn/van-ban). Cổng chạy CMS14 (DNN): bảng
// <tr class="rgRow|rgAltRow"> gồm 4 cột STT | Số ký hiệu | Ngày ban hành |
// Trích yếu (<a class="newPage" href="/Default.aspx?tabid=..&ID=..">).
// Có sẵn số hiệu + ngày ban hành dạng cột riêng nên không phải đoán từ tiêu đề.
// Trang chỉ hiện trang 1 (phân trang/loại văn bản dùng __doPostBack — không cào).
// Không cào trang chi tiết: chỉ dẫn dân ra detailUrl (trang nguồn).
// ============================================================

function toAbsoluteUrl(href, base) {
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

async function fetchListing() {
  const cheerio = require("cheerio");
  const res = await fetch(config.vanBanSourceUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (UBND-BenHien-VanBan/1.0)" },
  });
  if (!res.ok) throw new Error(`Nguồn văn bản trả về ${res.status}`);
  const $ = cheerio.load(await res.text());

  const rows = [];
  $("tr.rgRow, tr.rgAltRow").each((_, el) => {
    const $el = $(el);
    const a = $el.find("a.newPage").first();
    const title = a.text().replace(/\s+/g, " ").trim();
    const href = a.attr("href") || "";
    if (!title || !href) return;
    rows.push({
      title,
      detailUrl: toAbsoluteUrl(href, config.vanBanSourceUrl),
      soHieu: $el.find("span[id$=lbl_SoKyHieu]").first().text().trim(),
      dateStr: $el.find("span[id$=lbl_NgayBanHanh]").first().text().trim(), // dd/MM/yyyy
    });
  });
  return rows;
}

// dateStr dạng "dd/MM/yyyy" lấy trực tiếp từ .Ngaydang — không phải đoán từ tiêu đề.
function parseNgaydang(dateStr) {
  const m = (dateStr || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  // Giờ VN (UTC+7): mốc 00:00 VN = 17:00 UTC hôm trước -> offset -7h theo giờ UTC.
  return new Date(Date.UTC(parseInt(y), parseInt(mo) - 1, parseInt(d), -7, 0, 0, 0));
}

function parseSoHieu(title) {
  const m = title.match(/số\s+([^\s,()]+\/[^\s,()]+)/iu);
  return m ? m[1].replace(/[.,;]+$/, "") : "";
}

function detectCategory(title) {
  const t = title.toLowerCase();
  if (t.includes("chính sách")) return "chinh-sach";
  if (t.includes("quy định") || t.includes("quyết định") || t.includes("nghị quyết")) return "quy-dinh";
  if (t.includes("thông báo")) return "thong-bao";
  return "khac";
}

async function syncVanBan() {
  if (!config.vanBanSourceUrl) {
    console.log("[VanBan] Bỏ qua đồng bộ: VAN_BAN_SOURCE_URL chưa được cấu hình");
    return 0;
  }

  let rows;
  try {
    rows = await fetchListing();
  } catch (err) {
    console.error("[VanBan] Cào thất bại:", err.message);
    return 0;
  }

  const names = await getSiteNames();
  const sourceLabel = names.phrase ? `Cổng TTĐT ${names.phrase}` : "Cổng TTĐT";
  let upserted = 0;
  for (const r of rows) {
    const doc = {
      title: r.title,
      detailUrl: r.detailUrl,
      soHieu: r.soHieu || parseSoHieu(r.title),
      ngayBanHanh: parseNgaydang(r.dateStr),
      category: detectCategory(r.title),
      source: sourceLabel,
      crawledAt: new Date(),
    };
    await VanBan.updateOne({ detailUrl: doc.detailUrl }, { $set: doc }, { upsert: true });
    upserted++;
  }
  console.log(`[VanBan] Đồng bộ ${upserted} văn bản`);
  return upserted;
}

function startAutoSync() {
  const cron = require("node-cron");
  syncVanBan().catch((e) => console.error("[VanBan] Sync lần đầu lỗi:", e.message));
  cron.schedule("0 6,12,18 * * *", () => {
    syncVanBan().catch((e) => console.error("[VanBan] Sync định kỳ lỗi:", e.message));
  });
  console.log("[VanBan] Đã bật tự động đồng bộ văn bản - chính sách (3 lần/ngày)");
}

async function listVanBan(category = "", query = "", page = 1) {
  const filter = {};
  if (category && category !== "all") filter.category = category;
  if (query) {
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: regex }, { soHieu: regex }];
  }

  const LIMIT = 20;
  const skip = (Math.max(1, parseInt(page) || 1) - 1) * LIMIT;

  const [items, count] = await Promise.all([
    VanBan.find(filter).sort({ ngayBanHanh: -1, crawledAt: -1 }).skip(skip).limit(LIMIT).lean(),
    VanBan.countDocuments(filter),
  ]);

  return { items, count, totalPages: Math.max(1, Math.ceil(count / LIMIT)) };
}

module.exports = { fetchListing, syncVanBan, startAutoSync, listVanBan };
