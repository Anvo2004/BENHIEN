import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import API_BASE_URL from "./api-config.js";

// Toàn bộ thông tin nhận diện xã (tên, tỉnh, bản đồ, nội dung trang Dịch vụ...) nằm ở
// Backend (collection SiteInfo, sửa trong AdminWeb → "Nội dung MiniApp") — MiniApp KHÔNG
// hardcode. Đổi thông tin chỉ cần cập nhật ở backend, không phải build/deploy lại app.
// Khi chưa tải xong hoặc backend chưa có dữ liệu, các chuỗi là "" và giao diện tự ẩn
// phần đó thay vì hiện tên xã sai.
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

function derive(info) {
  const b = info?.branding || {};
  const contact = info?.contact || {};
  const unit = (b.unitType || "").trim();
  const name = (b.communeName || "").trim();
  const phrase = name ? `${unit ? `${unit} ` : ""}${name}` : ""; // "xã Bến Hiên"
  return {
    info: info || {},
    contact,
    guide: info?.servicesGuide || {},
    names: {
      appName: b.appName || "",
      shortName: b.shortName || "",
      communeName: name,
      phrase,
      title: cap(phrase), // "Xã Bến Hiên"
      office: contact.officeName || (phrase ? `UBND ${phrase}` : ""),
      province: b.province || "",
      provinceShort: b.provinceShort || "",
      badge: b.badge || "",
      mapUrl: b.mapUrl || "",
      logoUrl: b.logoUrl || "",
    },
  };
}

const EMPTY = derive(null);
const SiteContext = createContext({ ...EMPTY, loaded: false });

export const SiteProvider = ({ children }) => {
  const [info, setInfo] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/site-info`)
      .then((res) => res.json())
      .then((data) => setInfo(data || {}))
      .catch(() => setInfo({}))
      .finally(() => setLoaded(true));
  }, []);

  const value = useMemo(() => ({ ...derive(info), loaded }), [info, loaded]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
};

export const useSite = () => useContext(SiteContext);
