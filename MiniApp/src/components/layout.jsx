import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icons3DDefs } from "./ns/ns-icons3d.jsx";

// "Hiến kế" tạm ẩn khỏi điều hướng — trang /hien-ke chưa có backend lưu dữ
// liệu thật (bấm gửi chỉ alert() rồi mất), để dân bấm vào sẽ tưởng đã gửi
// thành công nhưng không ai nhận được. Route/trang vẫn còn trong code, chỉ bỏ
// lối vào cho tới khi nối API thật.
const TABS = [
  {
    key: "/",
    label: "Trang chủ",
    icon: (
      <>
        <path className="ns-t" d="M4 11l8-6.5 8 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" />
        <path d="M10 20.5v-5h4v5" />
      </>
    ),
  },
  {
    key: "/dich-vu",
    label: "Dịch vụ",
    icon: (
      <>
        <rect className="ns-t" x="4" y="4" width="6.5" height="6.5" rx="1.8" />
        <rect className="ns-t" x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
        <rect className="ns-t" x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
        <rect className="ns-t" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
      </>
    ),
  },
  // Nút giữa nổi to: Gửi phản ánh — chức năng dùng nhiều nhất, luôn trong tầm tay.
  { key: "/phan-anh", label: "Phản ánh", center: true },
  {
    key: "/lien-he",
    label: "Liên hệ",
    icon: (
      <path
        className="ns-t"
        d="M6.6 3.5h2.7l1.4 3.9-1.8 1.2a11 11 0 0 0 5.5 5.5l1.2-1.8 3.9 1.4v2.7a1.8 1.8 0 0 1-2 1.8A15.5 15.5 0 0 1 4.8 5.5a1.8 1.8 0 0 1 1.8-2z"
      />
    ),
  },
  {
    key: "/cong-dan",
    label: "Công dân",
    also: ["/tich-diem"],
    icon: (
      <>
        <circle className="ns-t" cx="12" cy="8" r="3.8" />
        <path className="ns-t" d="M4.5 20c.6-4 3.6-6 7.5-6s6.9 2 7.5 6z" />
      </>
    ),
  },
];

// Loa phản ánh của bộ giao diện Bến Hiên Số (nút tròn vàng cam giữa thanh tab).
const MegaphoneIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M33.5 17.5c2.6 1.8 4 4 4 6.5s-1.4 4.7-4 6.5" fill="none" stroke="#2F7FD0" strokeWidth="3" strokeLinecap="round" />
    <path d="M38 12.5c4 3 6 7 6 11.5s-2 8.5-6 11.5" fill="none" stroke="#2F7FD0" strokeWidth="3" strokeLinecap="round" />
    <path d="M13 29l3.5 9.5h4.5L18.5 29z" fill="#8A94A6" />
    <rect x="5" y="18.5" width="7" height="11" rx="2.5" fill="#5B6475" />
    <path d="M11 19.5L27 11v26l-16-8.5z" fill="#E8452C" />
    <ellipse cx="27" cy="24" rx="3.2" ry="13" fill="#C2301B" />
    <ellipse cx="27.6" cy="24" rx="1.6" ry="8.5" fill="#FFD9A8" />
  </svg>
);

// Thanh tab nổi, ô sáng trượt theo tab đang chọn (bộ giao diện Bến Hiên Số: ô xanh đậm + vạch vàng ở tab đang chọn).
// 5 ô: Trang chủ · Dịch vụ · [Phản ánh — nút tròn nổi giữa] · Liên hệ · Công dân. Ở các
// trang con (không thuộc tab nào) ô sáng ẩn đi, không đánh dấu nhầm tab.
const Layout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const activeIndex = TABS.findIndex(
    (t) => t.key === location.pathname || (t.also || []).includes(location.pathname)
  );

  return (
    <div className="layout">
      <Icons3DDefs />
      <div className="layout__content">{children}</div>
      <nav className="ns-bar" aria-label="Điều hướng chính">
        <div className="ns-tabs" style={{ gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}>
          <div
            className="ns-ind"
            style={{
              width: `${100 / TABS.length}%`,
              transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
              // Nút Phản ánh ở giữa tự nổi bật — không trượt ô sáng xuống dưới nó.
              opacity: activeIndex < 0 || TABS[activeIndex]?.center ? 0 : 1,
            }}
          >
            <i />
          </div>
          {TABS.map((tab, i) =>
            tab.center ? (
              <button
                key={tab.key}
                type="button"
                className={`ns-tab ns-fab ${i === activeIndex ? "ns-on" : ""}`}
                onClick={() => navigate(tab.key)}
                aria-label="Gửi phản ánh"
              >
                <span className="ns-fab__btn">
                  <MegaphoneIcon />
                </span>
                <span className="ns-fab__lb">{tab.label}</span>
              </button>
            ) : (
              <button
                key={tab.key}
                type="button"
                className={`ns-tab ${i === activeIndex ? "ns-on" : ""}`}
                onClick={() => navigate(tab.key)}
              >
                <svg className="ns-sv" viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
                  {tab.icon}
                </svg>
                <span>{tab.label}</span>
              </button>
            )
          )}
        </div>
      </nav>
    </div>
  );
};

export default Layout;
