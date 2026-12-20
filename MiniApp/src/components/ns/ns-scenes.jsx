import React from "react";
import canh1 from "../../static/hero/canh-1.jpg";
import canh2 from "../../static/hero/canh-2.jpg";
import canh3 from "../../static/hero/canh-3.jpg";

// Ảnh phong cảnh xã: 3 ảnh tự chuyển (crossfade + zoom chậm) hoàn toàn bằng
// CSS — xem `.ns-photos` trong ns.css. Ảnh gốc ở docs/Images, bản thu nhỏ ở
// static/hero/. Muốn đổi ảnh: thay file trong static/hero/ (giữ tên) rồi build.
const PHOTOS = [canh1, canh2, canh3];

const HeroPhotos = () => (
  <div className="ns-photos" aria-hidden="true">
    {PHOTOS.map((src, i) => (
      <img key={src} src={src} alt="" className={`ns-photo ns-photo--${i + 1}`} decoding="async" />
    ))}
    <div className="ns-photos__shade" />
  </div>
);

// Khung "Ảnh toàn cảnh xã" của Trang chủ (bộ giao diện Bến Hiên Số): thẻ 16:9
// viền trắng, kéo chồng lên phần đầu vàng cam, bên trong là 3 ảnh tự chuyển.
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
