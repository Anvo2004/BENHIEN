import React from "react";
import canh1 from "../../static/hero/canh-1.jpg";
import canh2 from "../../static/hero/canh-2.jpg";
import canh3 from "../../static/hero/canh-3.jpg";

// Nền hero: ảnh phong cảnh (thay cảnh núi SVG của bộ thiết kế Nông Sơn Số).
// 3 ảnh tự chuyển (crossfade + zoom chậm) hoàn toàn bằng CSS — xem
// `.ns-photos` trong ns.css. Ảnh gốc ở docs/Images, bản thu nhỏ ở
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

// Giữ 2 tên export cũ để các trang đang dùng (home, services, contact,
// cong-dan) không phải sửa.
export const HeroScene = HeroPhotos;
export const HeroSceneSmall = HeroPhotos;
