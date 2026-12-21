const cheerio = require("cheerio");
const config = require("../config");
const News = require("../models/News");
const { getSiteNames } = require("./siteNames");
const { uploadFromBuffer } = require("../utils/cloudinary");
const { toJpeg, MAX_DOWNLOAD_BYTES } = require("../utils/imageHost");

// ============================================================
// Cào tin tức từ cổng TTĐT xã Bến Hiên (config.newsSourceUrl = origin, vd.
// https://benhien.danang.gov.vn) → Mongo News.
//
// Cổng chạy CMS14 (DNN). Trang danh sách chuyên mục (vd. /tin-tuc-su-kien,
// /tin-tuc-su-kien/chinh-tri) liệt kê mỗi tin trong <div class="tinchinh">:
//   a.tieudetin[href=.../chi-tiet-tin/group/<g>/nid/<nid>/<slug>]  (tiêu đề)
//   img.anhminhhoa[src=/CMS14/pic/thumb/...]                        (ảnh)
//   span[id$=lbl_NoiDungGioiThieu]                                  (tóm tắt)
// Danh sách KHÔNG có ngày đăng riêng (p.ngaynguoiluot rỗng) → ngày đăng thật đọc 1
// lần từ trang chi tiết ("Ngày đăng: 10:14 | 21/10/2026", span[id$=lbl_ct_ngaydang]
// — fetchPublishDate), ngày trong tóm tắt chỉ là dự phòng. Ảnh thumb trả đúng Content-Type nên nhúng
// thẳng URL tuyệt đối, không cần re-host.
// ============================================================

const UA = "Mozilla/5.0 (compatible; BenHienMiniAppBot/1.0)";

// Các chuyên mục sẽ cào (path : nhãn). Chuyên mục cụ thể đặt TRƯỚC, mục tổng
// "tin-tuc-su-kien" đặt CUỐI để tin nào trùng nid thì giữ nhãn cụ thể.
// Đường dẫn lấy từ menu thật của cổng (kiểm tra 2026-09-29 ở Nông Sơn; cổng Bến Hiên
// cùng CMS14, 2026-12-12: 8 mục tin-tuc-su-kien/* đều có tin, 4 mục đat-va-nguoi/* còn trống).
const CATEGORIES = [
  ["tin-tuc-su-kien/chinh-tri", "Chính trị"],
  ["tin-tuc-su-kien/kinh-te-xa-hoi", "Kinh tế - Xã hội"],
  ["tin-tuc-su-kien/van-hoa-xa-hoi-va-moi-truong", "Văn hóa - Xã hội"],
  ["tin-tuc-su-kien/chuyen-đoi-so", "Chuyển đổi số"],
  ["tin-tuc-su-kien/cai-cach-hanh-chinh", "Cải cách hành chính"],
  ["tin-tuc-su-kien/an-ninh-quoc-phong", "Quốc phòng - AN"],
  ["tin-tuc-su-kien/nong-thon-moi", "Nông thôn mới"],
  ["tin-tuc-su-kien/hoat-đong-khoi-đang-mat-tran", "Mặt trận - Đoàn thể"],
  // Mục "Đất và người" (văn hóa - du lịch): hiện phần lớn còn trống, cào để tự có tin khi xã đăng.
  ["đat-va-nguoi/di-tich-danh-nhan", "Di tích"],
  ["đat-va-nguoi/danh-lam-thang-canh", "Danh lam"],
  ["đat-va-nguoi/du-lich", "Du lịch"],
  ["đat-va-nguoi/lang-nghe-le-hoi", "Làng nghề - Lễ hội"],
  ["tin-tuc-su-kien", "Tin tức"],
];

function isConfigured() {
  return Boolean(config.newsSourceUrl);
}

function toAbsoluteUrl(src, base) {
  if (!src) return "";
  try {
    return new URL(src, base).href.replace(/^http:\/\//i, "https://");
  } catch {
    return "";
  }
}

// "ngày 28/9/2026" / "28/9/2026" trong tóm tắt → dd/MM/yyyy; không có thì "".
// Tóm tắt hay nhắc mốc lịch sử ("kỷ niệm 37 năm ngày thành lập 6/12/1989") — chỉ nhận
// ngày hợp lệ trong 2 năm gần đây, không ở tương lai, để không hiện tin "đăng năm 1989".
const MAX_NEWS_AGE_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const FUTURE_SLACK_MS = 2 * 24 * 60 * 60 * 1000;
function extractDate(summary) {
  const now = Date.now();
  for (const m of summary.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)) {
    const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const t = new Date(y, mo - 1, d);
    if (t.getDate() !== d || t.getMonth() !== mo - 1) continue; // 31/2, 13/13...
    if (t.getTime() > now + FUTURE_SLACK_MS || t.getTime() < now - MAX_NEWS_AGE_MS) continue;
    return `${String(d).padStart(2, "0")}/${String(mo).padStart(2, "0")}/${y}`;
  }
  return "";
}

// Tin không có ảnh đại diện: CMS14 vẫn trả ảnh giữ chỗ /images/noimage.png ("IMAGE
// NOT AVAILABLE" — kiểm tra 2026-12-21, tin nid 4489/4486). Coi như KHÔNG có ảnh để
// thẻ tin/bài OA dùng ZALO_ARTICLE_DEFAULT_COVER thay vì gửi ảnh giữ chỗ cho dân.
const PLACEHOLDER_IMG_RE = /\/images\/no-?image\.(png|jpe?g|gif)(?:[?#]|$)/i;
const realThumb = (url) => (url && !PLACEHOLDER_IMG_RE.test(url) ? url : "");

async function fetchCategory(origin, path, tag) {
  const url = `${origin}/${encodeURI(path)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
  const $ = cheerio.load(await res.text());
  const items = [];

  $("div.tinchinh").each((_, el) => {
    const $el = $(el);
    const a = $el.find("a.tieudetin").first();
    const href = a.attr("href") || "";
    const nidMatch = href.match(/nid\/(\d+)/);
    if (!nidMatch) return;
    const title = (a.text() || a.attr("title") || "").replace(/\s+/g, " ").trim();
    if (!title) return;
    const summary = $el.find("span[id$=lbl_NoiDungGioiThieu]").first().text().replace(/\s+/g, " ").trim();
    items.push({
      nid: Number(nidMatch[1]),
      title,
      summary,
      date: extractDate(summary),
      tag,
      link: toAbsoluteUrl(href, origin),
      imageUrl: realThumb(toAbsoluteUrl($el.find("img.anhminhhoa").first().attr("src"), origin)),
    });
  });
  return items;
}

// Trả [{ nid, title, summary, date, tag, link, imageUrl }], đã khử trùng theo nid.
// Lỗi 1 chuyên mục không làm hỏng cả lượt cào.
async function fetchListing() {
  const origin = new URL(config.newsSourceUrl).origin;
  const seen = new Set();
  const items = [];
  for (const [path, tag] of CATEGORIES) {
    try {
      for (const it of await fetchCategory(origin, path, tag)) {
        if (seen.has(it.nid)) continue;
        seen.add(it.nid);
        items.push(it);
      }
    } catch (err) {
      console.warn(`[News] Bỏ qua chuyên mục ${path}: ${err.message}`);
    }
  }
  return items;
}

// Ảnh thumb của cổng CMS14 bị trình duyệt/WebView chặn khi nhúng thẳng từ domain khác
// (net::ERR_BLOCKED_BY_ORB — đã kiểm tra trên Chrome, Nông Sơn 2026-10-05, giống ghi
// chú ở Thăng Điền). Nên tải về và phát từ domain API của mình: Cloudinary nếu có cấu
// hình, không thì ghi ra Backend/public/images/benhien-news (xem utils/cloudinary.js).
const IMG_MAX_BYTES = 4 * 1024 * 1024;
// Ảnh còn trỏ về chính cổng nguồn (host của NEWS_SOURCE_URL) — không ghi cứng domain.
const sourceHost = () => {
  try {
    return new URL(config.newsSourceUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
};
const isSourceImage = (u) => {
  const host = sourceHost();
  if (!host || !u) return false;
  try {
    return new URL(u).hostname.toLowerCase() === host;
  } catch {
    return false;
  }
};

async function rehostImage(srcUrl) {
  try {
    const res = await fetch(srcUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return "";
    if (/text\/html/i.test(res.headers.get("content-type") || "")) return "";
    let buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_DOWNLOAD_BYTES) return "";
    // Ảnh quá nặng (vd. infographic PNG 5,5 MB — tin nid 4488) → thu nhỏ thành JPEG
    // thay vì bỏ trắng ảnh đại diện như trước.
    if (buffer.length > IMG_MAX_BYTES) {
      const before = buffer.length;
      buffer = (await toJpeg(buffer)).jpeg;
      console.log(`[News] Thu nhỏ ảnh ${(before / 1048576).toFixed(2)}MB → ${Math.round(buffer.length / 1024)}KB: ${srcUrl}`);
    }
    const result = await uploadFromBuffer(buffer, "benhien-news");
    return result.secure_url || "";
  } catch (err) {
    console.warn(`[News] Bỏ qua ảnh lỗi ${srcUrl}: ${err.message}`);
    return "";
  }
}

// Upsert theo nid — tin mới tạo mới, tin đã có cập nhật lại text/ảnh (ảnh nhúng
// thẳng từ nguồn, không lưu file riêng nên cứ ghi đè theo bản mới nhất).
async function syncNews() {
  if (!isConfigured()) {
    console.log("[News] Bỏ qua đồng bộ: NEWS_SOURCE_URL chưa được cấu hình");
    return 0;
  }
  const items = await fetchListing();
  const { office } = await getSiteNames();
  let created = 0;
  for (const it of items) {
    const existing = await News.findOne({ nid: it.nid }).select("_id imageUrl date publishedAt").lean();
    if (existing) {
      const set = { title: it.title, summary: it.summary, tag: it.tag, link: it.link };
      // Ngày đã có thì giữ (không ghi đè bằng "" khi tóm tắt không nhắc ngày);
      // chưa có thì đọc ngày đăng từ trang chi tiết — mỗi tin chỉ 1 lần.
      if (!existing.date) {
        const date = (await fetchPublishDate(it.link)) || it.date;
        if (date) set.date = date;
      }
      if (!existing.publishedAt) {
        const publishedAt = toPublishedAt(set.date || existing.date);
        if (publishedAt) set.publishedAt = publishedAt;
      }
      // Cổng không còn/không có ảnh đại diện (ảnh giữ chỗ noimage đã bị lọc) → bỏ
      // ảnh đã lưu (bản cũ lưu nhầm chính ảnh giữ chỗ "IMAGE NOT AVAILABLE").
      if (!it.imageUrl && existing.imageUrl) set.imageUrl = "";
      // Tin cũ còn trỏ ảnh về cổng xã (bị chặn) → tải về một lần; đã host rồi thì giữ nguyên.
      else if (!existing.imageUrl || isSourceImage(existing.imageUrl)) {
        const hosted = it.imageUrl ? await rehostImage(it.imageUrl) : "";
        if (hosted) set.imageUrl = hosted;
      }
      await News.updateOne({ nid: it.nid }, { $set: set });
      continue;
    }
    const imageUrl = it.imageUrl ? await rehostImage(it.imageUrl) : "";
    // Ngày đăng trên cổng (trang chi tiết); ngày trong tóm tắt chỉ là dự phòng vì
    // thường là ngày diễn ra sự kiện, không phải ngày đăng tin.
    const date = (await fetchPublishDate(it.link)) || it.date;
    await News.create({
      nid: it.nid,
      title: it.title,
      summary: it.summary,
      date,
      // Không đọc được ngày đăng thì coi như vừa đăng (tin vừa xuất hiện trên cổng).
      publishedAt: toPublishedAt(date) || new Date(),
      tag: it.tag,
      source: office,
      link: it.link,
      imageUrl,
      scrapedAt: new Date(),
    });
    created++;
  }
  console.log(`[News] Đồng bộ ${items.length} tin (mới: ${created})`);
  return created;
}

// ===== Nội dung đầy đủ 1 tin (trang chi tiết) — dùng để tạo bài viết OA đầy đủ =====
// Trang chi tiết portal VNPT: .ArticleDetailControl > .ArticleHeader (tiêu đề),
// .ArticleSummary (sapo), .ArticleContent (thân bài: <p> xen <div><img>, bảng,
// danh sách). Duyệt thân bài ĐÚNG THỨ TỰ, gom đoạn văn liên tiếp thành 1 khối
// chữ, mỗi ảnh 1 khối ảnh; bảng thành từng dòng "ô | ô". Đã chạy thử trên 7
// bài thật của cổng mẫu (MINIAPP_TRALIEN; tin thường, bài dài, danh sách ứng cử có ảnh).
// Trang chi tiết CMS14 (benhien.danang.gov.vn, kiểm tra 2026-12-21 trên 3 tin
// nid 4471/4469/4452): sapo ở .qti_gioithieu, thân bài ở div.qti_ct_noidung (<p>
// xen <img src="/Portals/0/...">) — dùng cùng thuật toán duyệt ở trên. Không khớp
// selector nào thì trả [] và bài OA tự lùi về bản tóm tắt (thẻ mở trang tin gốc).
const DETAIL_BLOCK_TAGS = new Set([
  "p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ul", "ol", "blockquote",
  "figure", "figcaption", "section", "article", "table", "thead", "tbody", "tr",
]);
// Nội dung bài OA không thể hiện được: file đính kèm (tin "V/v tin bão..." chỉ có
// PDF nhúng + nút "Tải về") và khung nhúng (iframe/video).
const DETAIL_FILE_RE = /\.(pdf|docx?|xlsx?|pptx?|zip|rar)(?:[?#]|$)/i;
const DETAIL_EMBED_TAGS = new Set(["iframe", "embed", "object", "video", "audio"]);

// → [{ type: "text", paragraphs: [...] } | { type: "image", url } | { type: "file", url }]
// — sapo (nếu có) là đoạn đầu; "file" = tài liệu đính kèm/khung nhúng.
function parseNewsDetail(html, pageUrl) {
  const $ = cheerio.load(html);
  const root = [".ArticleDetailControl .ArticleContent", ".ArticleContent", ".qti_ct_noidung"]
    .map((sel) => $(sel).first())
    .find((el) => el.length) || $([]);
  const sapo = ($(".ArticleSummary").first().text() || $(".qti_gioithieu").first().text())
    .replace(/\s+/g, " ")
    .trim();

  const blocks = sapo ? [{ type: "text", paragraphs: [sapo] }] : [];
  let para = "";
  const flush = () => {
    const text = para.replace(/\s+/g, " ").trim();
    para = "";
    if (!text) return;
    const last = blocks[blocks.length - 1];
    if (last && last.type === "text") last.paragraphs.push(text);
    else blocks.push({ type: "text", paragraphs: [text] });
  };
  const walk = (node) => {
    if (node.type === "text") {
      para += node.data;
      return;
    }
    if (node.type !== "tag" || node.name === "script" || node.name === "style") return;
    if (node.name === "img") {
      const src = $(node).attr("src") || $(node).attr("data-src") || "";
      // new URL().href giữ nguyên %XX sẵn có, chỉ mã hoá dấu cách/chữ có dấu trong src.
      const url = src ? toAbsoluteUrl(src, pageUrl) : "";
      if (url) {
        flush();
        blocks.push({ type: "image", url });
      }
      return;
    }
    const fileUrl =
      node.name === "a" && DETAIL_FILE_RE.test($(node).attr("href") || "")
        ? $(node).attr("href")
        : DETAIL_EMBED_TAGS.has(node.name)
          ? $(node).attr("src") || $(node).attr("data") || $(node).find("source").attr("src") || ""
          : null;
    if (fileUrl !== null) {
      // Bỏ chữ của link tải ("Tải về") — thay bằng khối file; cùng 1 file (link +
      // khung xem PDF) chỉ giữ 1 lần.
      const url = fileUrl ? toAbsoluteUrl(fileUrl, pageUrl) : "";
      if (url && !blocks.some((b) => b.type === "file" && b.url === url)) {
        flush();
        blocks.push({ type: "file", url });
      }
      return;
    }
    if (node.name === "br") return flush();
    if (node.name === "td" || node.name === "th") {
      for (const child of node.children || []) walk(child);
      para += " | ";
      return;
    }
    const isBlock = DETAIL_BLOCK_TAGS.has(node.name);
    if (isBlock) flush();
    for (const child of node.children || []) walk(child);
    if (node.name === "tr") para = para.replace(/\s*\|\s*$/, "");
    if (isBlock) flush();
  };
  root.contents().each((_, node) => walk(node));
  flush();
  return blocks;
}

async function fetchNewsDetail(link) {
  const res = await fetch(link, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Không tải được trang chi tiết: HTTP ${res.status}`);
  return parseNewsDetail(await res.text(), link);
}

// "dd/MM/yyyy" → Date lúc 0h giờ VN; sai định dạng → null.
function toPublishedAt(ddmmyyyy) {
  const m = String(ddmmyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Điều kiện Mongo "tin mới": ngày đăng trong config.newsAutoMaxAgeDays ngày gần nhất.
// Dùng cho luồng TỰ ĐỘNG (zaloNewsService.postPendingArticles, newsCardService
// findAutoCandidates) — tin không rõ ngày đăng cũng bị loại (thà bỏ sót còn hơn gửi tin cũ).
function freshNewsFilter(now = Date.now()) {
  return { publishedAt: { $gte: new Date(now - config.newsAutoMaxAgeDays * 24 * 60 * 60 * 1000) } };
}

// Ngày đăng thật của tin: trang danh sách CMS14 không ghi ngày, chỉ trang chi tiết
// có "Ngày đăng: 10:14 | 21/10/2026" (span id ...lbl_ct_ngaydang — kiểm tra trên
// benhien.danang.gov.vn 2026-12-21). Trả "dd/MM/yyyy" hoặc "" nếu không đọc được
// (không làm hỏng lượt cào).
async function fetchPublishDate(link) {
  try {
    const res = await fetch(link, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return "";
    const $ = cheerio.load(await res.text());
    const raw = $("span[id$=lbl_ct_ngaydang]").first().text();
    const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}` : "";
  } catch (err) {
    console.warn(`[News] Không đọc được ngày đăng (${link}): ${err.message}`);
    return "";
  }
}

// Tin mới nhất — sắp theo nid giảm dần (id bài lớn hơn ~ bài mới hơn).
async function listNews(limit = 20) {
  return News.find().sort({ nid: -1 }).limit(limit).lean();
}

function startAutoSync() {
  const cron = require("node-cron");
  syncNews().catch((e) => console.error("[News] Sync lần đầu lỗi:", e.message));
  cron.schedule("30 5,11,17 * * *", () => {
    syncNews().catch((e) => console.error("[News] Sync định kỳ lỗi:", e.message));
  });
  console.log("[News] Đã bật tự động cào tin tức (3 lần/ngày)");
}

module.exports = {
  fetchListing,
  syncNews,
  listNews,
  startAutoSync,
  isConfigured,
  parseNewsDetail,
  fetchNewsDetail,
  rehostImage,
  isSourceImage,
  fetchPublishDate,
  toPublishedAt,
  freshNewsFilter,
};
