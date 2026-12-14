const config = require("../config");

// URL script nhúng Chative (CHATIVE_WIDGET_URL) nếu hợp lệ, ngược lại "" (= tắt).
// Chỉ nhận https://*.chative.io để giá trị cấu hình sai/lạ không thành script
// tuỳ ý chạy trong trang /tro-ly-cong-dan.
function getChativeWidgetUrl() {
  const raw = String(config.chative.widgetUrl || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    const okHost = u.hostname === "chative.io" || u.hostname.endsWith(".chative.io");
    return u.protocol === "https:" && okHost ? u.toString() : "";
  } catch {
    return "";
  }
}

const escapeAttr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Trang HTML chứa riêng chatbot — MiniApp nhúng trang này bằng iframe (mục
// "Trợ lý Công dân số"). Tách ra trang riêng thay vì chèn script Chative thẳng
// vào MiniApp: script bên thứ ba không chạm được vào MiniApp (token Zalo...), và
// MiniApp chỉ cần nhúng domain Backend đã khai báo sẵn với Zalo.
// Mở sẵn khung chat (không chỉ hiện nút bong bóng): chờ widget sẵn sàng — lúc đó
// window.ChativeApi được widget thay bằng hàm thật (không còn hàng đợi `.q`) —
// rồi gọi lệnh "openChatWindow" của Chative.
function renderChativePage(widgetUrl) {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<title>Trợ lý Công dân số</title>
<style>
  html, body { margin: 0; height: 100%; background: #fff; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .wait { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; color: #536C84; font-size: 14px; }
</style>
</head>
<body>
<div class="wait" id="wait">Đang kết nối Trợ lý Công dân số…</div>
<script src="${escapeAttr(widgetUrl)}" defer></script>
<script>
(function () {
  var tries = 0;
  var timer = setInterval(function () {
    tries += 1;
    var api = window.ChativeApi;
    if (typeof api === "function" && !api.q) {
      clearInterval(timer);
      api("openChatWindow");
      document.getElementById("wait").style.display = "none";
    } else if (tries > 60) {
      clearInterval(timer);
      document.getElementById("wait").textContent = "Chưa kết nối được Trợ lý Công dân số. Vui lòng thử lại sau.";
    }
  }, 500);
})();
</script>
</body>
</html>`;
}

module.exports = { getChativeWidgetUrl, renderChativePage };
