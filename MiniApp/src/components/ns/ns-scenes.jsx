import React, { useEffect, useState } from "react";
import { useSite } from "../../data/site-context.jsx";
import canh1 from "../../static/hero/canh-1.jpg";
import canh2 from "../../static/hero/canh-2.jpg";
import canh3 from "../../static/hero/canh-3.jpg";

// Ảnh banner Trang chủ lấy từ Backend (SiteInfo.heroPhotos, chưa cấu hình thì
// Backend trả bộ mặc định ở Backend/public/brand/hero) — đổi ảnh/thứ tự không cần
// build lại MiniApp. 3 ảnh đóng gói sẵn dưới đây chỉ dùng khi không tải được từ Backend.
const FALLBACK = [canh1, canh2, canh3];
const SLIDE_MS = 5000;

const HeroPhotos = () => {
  const { heroPhotos, loaded } = useSite();
  const photos = heroPhotos.length ? heroPhotos : loaded ? FALLBACK : [];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
    if (photos.length < 2) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % photos.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [photos.join("|")]);

  return (
    <div className="ns-photos" aria-hidden="true">
      {photos.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`bhs-slide${i === idx ? " is-on" : ""}`}
          decoding="async"
          loading={i < 2 ? "eager" : "lazy"}
        />
      ))}
      <div className="ns-photos__shade" />
    </div>
  );
};

// Khung "Ảnh toàn cảnh xã" của Trang chủ (bộ giao diện Bến Hiên Số): thẻ 16:9
// viền trắng, kéo chồng lên phần đầu vàng cam, bên trong là các ảnh tự chuyển
// (mờ dần + zoom chậm, xem `.bhs-slide` trong bhs-theme.css).
export const PhotoCard = ({ caption }) => (
  <div className="bhs-photo ns-rs">
    <HeroPhotos />
    {caption && <span className="bhs-photo__cap">{caption}</span>}
  </div>
);

// Hoạ tiết của phần đầu vàng cam: vòng tròn trắng góc phải trên + tròn cam
// góc trái dưới. Đặt làm con ĐẦU TIÊN của `.ns-hero`: lớp `.bhs-decos` tự cắt
// phần thừa nên hero không cần overflow:hidden (để ô gợi ý tìm kiếm tràn ra ngoài).
export const HeroDeco = () => (
  <div className="bhs-decos" aria-hidden="true">
    <svg className="bhs-deco bhs-deco--a" viewBox="0 0 260 260" aria-hidden="true">
      <circle cx="130" cy="130" r="128" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      <circle cx="130" cy="130" r="92" fill="#fff" fillOpacity=".16" />
    </svg>
    <svg className="bhs-deco bhs-deco--b" viewBox="0 0 140 140" aria-hidden="true">
      <circle cx="70" cy="70" r="68" fill="#FF8A00" fillOpacity=".35" />
    </svg>
  </div>
);

// Tên export cũ: phần đầu các tab chính giờ là nền vàng cam + hoạ tiết.
export const HeroScene = HeroDeco;
export const HeroSceneSmall = HeroDeco;
