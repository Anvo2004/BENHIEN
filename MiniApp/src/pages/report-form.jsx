import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Page } from "zmp-ui";
import {
  getUserInfo,
  chooseImage,
  getLocation,
  getAccessToken,
  authorize,
  setNavigationBarColor,
} from "zmp-sdk/apis";
import API_BASE_URL from "../data/api-config.js";
import { isLinked, openCitizen } from "../data/citizen.js";
import { useSite } from "../data/site-context.jsx";
import "../css/report-form.css";

const PHONE_RE = /^(0|\+84)[3-9]\d{8}$/;
const MAX_IMAGES = 5;

// Lấy toạ độ — 2 đường, thử lần lượt:
// 1) Định vị của Zalo (zmp-sdk getLocation): chạy trong app Zalo thật, kể cả iOS/Android nơi
//    WebView KHÔNG cho navigator.geolocation. API này chỉ trả `token`; toạ độ do Backend đổi
//    qua Zalo Open API (POST /api/public/zalo-location). Cần Mini App đã được cấp quyền
//    "Vị trí" (scope.userLocation) trong Zalo Mini App Console → Quản lý quyền.
// 2) Web Geolocation chuẩn (navigator.geolocation): dự phòng cho Simulator/trình duyệt, nơi
//    getLocation() không trả token.
async function detectViaZalo() {
  try {
    await authorize({ scopes: ["scope.userLocation"] });
  } catch (err) {
    // Người dùng từ chối quyền vị trí, hoặc môi trường không hỗ trợ authorize — thử tiếp,
    // getLocation() sẽ tự báo lỗi nếu thật sự thiếu quyền.
  }
  const { token } = await getLocation();
  if (!token) throw new Error("Môi trường này không trả token vị trí");
  const accessToken = await getAccessToken();
  const res = await fetch(`${API_BASE_URL}/api/public/zalo-location`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken, token }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.lat !== "number") throw new Error(data.error || "Không đổi được vị trí");
  return { lat: data.lat, lng: data.lng };
}

function detectViaBrowser() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Trình duyệt không hỗ trợ định vị"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => reject(new Error("Không lấy được vị trí")),
      // maximumAge: 0 — luôn đo GPS mới, không dùng vị trí cũ đã cache.
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

async function detectLocation() {
  try {
    return await detectViaZalo();
  } catch (zaloErr) {
    try {
      return await detectViaBrowser();
    } catch (browserErr) {
      // Báo lỗi của đường Zalo (đúng ngữ cảnh khi chạy trong app) để dễ chẩn đoán.
      throw zaloErr;
    }
  }
}

// Dịch toạ độ → địa chỉ đọc được qua Backend (KHÔNG gọi Nominatim thẳng từ
// đây — WebView Zalo Mini App thật chỉ cho fetch tới domain đã khai báo,
// xem comment ở route /api/public/reverse-geocode phía Backend).
// Địa chỉ dựng từ đúng toạ độ hiện tại của máy — không tra được thì hiện toạ độ
// gốc để người dân tự sửa, KHÔNG thay bằng địa chỉ mặc định của xã.
async function reverseGeocode(lat, lng) {
  const raw = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/public/reverse-geocode?lat=${lat}&lng=${lng}`
    );
    const data = await res.json().catch(() => ({}));
    return res.ok && data.address ? data.address : raw;
  } catch {
    return raw;
  }
}

// ===== Biểu tượng (SVG nét, theo mẫu docs/phan-anh-kien-nghi.html) =====
const Ico = ({ d, size = 22, width = 1.9, children }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {d ? <path d={d} /> : children}
  </svg>
);

// Lĩnh vực lấy từ danh mục thật (AdminWeb → Danh mục), icon chọn theo tên.
const CATEGORY_ICONS = [
  [/giao thông|hạ tầng|đường/i, "M4 21L8 3M20 21L16 3M12 4v2M12 10v3M12 17v3"],
  [/điện|chiếu sáng/i, "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"],
  [/môi trường|rác|vệ sinh/i, "M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l7-7"],
  [/an ninh|trật tự/i, "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4"],
  [/đất đai|xây dựng|nhà/i, "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"],
  [/y tế|sức khỏe|sức khoẻ/i, "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"],
  [/giáo dục|trường|học/i, "M2 9l10-5 10 5-10 5-10-5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"],
];
const OTHER_ICON = "M12 8v8M8 12h8M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z";
const categoryIcon = (name = "") => (CATEGORY_ICONS.find(([re]) => re.test(name)) || [])[1] || OTHER_ICON;

const I = {
  back: "M15 18l-6-6 6-6",
  clock: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 7v5l3 2",
  pen: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  info: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  target: "M12 2v3M12 19v3M2 12h3M19 12h3M12 19a7 7 0 1 0 0-14a7 7 0 0 0 0 14zM12 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5z",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5z",
  camera: "M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7z",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z",
  check: "M5 12l5 5 9-10",
};

// Thanh điều hướng native của Zalo: tông cam khi ở trang này, trả lại màu mặc định
// (app-config.json) khi rời trang. Ngoài app Zalo API này lỗi — bỏ qua.
const NAV_FORM = { color: "#FFAE1F", textColor: "black" };
const NAV_DEFAULT = { color: "#1a73e8", textColor: "white" };
const setNavColor = (opt) => {
  try {
    Promise.resolve(setNavigationBarColor(opt)).catch(() => {});
  } catch {
    /* ngoài app Zalo */
  }
};

const Hero = ({ title, sub, onBack, onMine }) => (
  <header className="rf-hero">
    <svg className="rf-hero__deco" aria-hidden="true" width="260" height="260" viewBox="0 0 260 260" style={{ right: -90, top: -70 }}>
      <circle cx="130" cy="130" r="128" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      <circle cx="130" cy="130" r="92" fill="#fff" fillOpacity=".16" />
    </svg>
    <svg className="rf-hero__deco" aria-hidden="true" width="140" height="140" viewBox="0 0 140 140" style={{ left: -50, bottom: -60 }}>
      <circle cx="70" cy="70" r="68" fill="#FF8A00" fillOpacity=".35" />
    </svg>
    <div className="rf-hero__row">
      <button type="button" className="rf-icon-btn" aria-label="Quay lại" onClick={onBack}>
        <Ico d={I.back} width={2.2} />
      </button>
      {onMine && (
        <button type="button" className="rf-pill-btn" onClick={onMine}>
          <span className="rf-c-deep"><Ico d={I.clock} size={18} width={2} /></span>
          Phản ánh của tôi
        </button>
      )}
    </div>
    <div>
      <h1>{title}</h1>
      <p>{sub}</p>
    </div>
  </header>
);

const ReportFormPage = () => {
  const { names: n } = useSite();
  const navigate = useNavigate();
  const [zaloUser, setZaloUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [contact, setContact] = useState("");
  const [linkedPhone, setLinkedPhone] = useState(""); // SĐT của hồ sơ Công dân đã liên kết
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [locationMode, setLocationMode] = useState("auto"); // "auto" | "manual"
  const [gpsAddress, setGpsAddress] = useState(""); // địa chỉ dịch từ GPS (chế độ "Vị trí hiện tại")
  const [manualAddress, setManualAddress] = useState(""); // địa chỉ tự nhập
  const [coords, setCoords] = useState(null); // { lat, lng } | null
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [images, setImages] = useState([]); // [{ previewUrl }]
  const [fieldErrors, setFieldErrors] = useState({}); // { content?, contact? }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const toastTimer = useRef(null);

  const address = locationMode === "auto" ? gpsAddress : manualAddress.trim();

  useEffect(() => {
    setNavColor(NAV_FORM);
    getUserInfo({ autoRequestPermission: true })
      .then(({ userInfo }) => setZaloUser(userInfo))
      .catch(() => setZaloUser(null));

    // Đã liên kết tab Công dân → điền sẵn SĐT của hồ sơ (người dân vẫn sửa được).
    if (isLinked()) {
      openCitizen({})
        .then(({ citizen }) => {
          if (citizen?.phone) {
            setLinkedPhone(citizen.phone);
            setContact((cur) => cur || citizen.phone);
          }
        })
        .catch(() => {});
    }

    fetch(`${API_BASE_URL}/api/public/categories`)
      .then((res) => res.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => setCategories([]));

    return () => {
      setNavColor(NAV_DEFAULT);
      clearTimeout(toastTimer.current);
    };
  }, []);

  // Sang màn hình "Đã tiếp nhận" (hoặc quay lại form) thì cuộn về đầu trang.
  useEffect(() => {
    document.querySelector(".rf-page")?.scrollTo?.(0, 0);
    window.scrollTo(0, 0);
  }, [submitted]);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  const handleChooseImage = async () => {
    if (images.length >= MAX_IMAGES) return;
    try {
      const { filePaths } = await chooseImage({ count: MAX_IMAGES - images.length });
      if (filePaths.length > MAX_IMAGES - images.length) showToast(`Chỉ được tối đa ${MAX_IMAGES} ảnh`);
      setImages((prev) => [...prev, ...filePaths.map((url) => ({ previewUrl: url }))].slice(0, MAX_IMAGES));
    } catch (err) {
      // người dùng huỷ chọn ảnh — không cần báo lỗi
    }
  };

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAutoLocation = async () => {
    setLocationLoading(true);
    setLocationError("");
    try {
      const { lat, lng } = await detectLocation();
      setCoords({ lat, lng });
      setGpsAddress(await reverseGeocode(lat, lng));
    } catch (err) {
      setLocationError("Không lấy được vị trí. Hãy cho phép Zalo truy cập vị trí, hoặc chọn “Tự nhập”.");
      showToast("Không lấy được vị trí. Hãy cấp quyền hoặc chọn “Tự nhập”.");
    } finally {
      setLocationLoading(false);
    }
  };

  const switchMode = (mode) => {
    setLocationMode(mode);
    // Chuyển sang tự nhập khi đã có địa chỉ GPS → điền sẵn để người dân sửa tiếp.
    if (mode === "manual" && !manualAddress && gpsAddress) setManualAddress(gpsAddress);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedContact = contact.replace(/\s+/g, "");
    const errs = {};
    if (content.trim().length < 5) errs.content = "Vui lòng mô tả nội dung phản ánh (ít nhất 5 ký tự).";
    if (!PHONE_RE.test(trimmedContact)) errs.contact = "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).";
    setFieldErrors(errs);
    if (errs.content || errs.contact) {
      document.getElementById(errs.content ? "rf-content" : "rf-phone")?.focus();
      return;
    }
    if (!zaloUser?.id) {
      setError("Không lấy được thông tin tài khoản Zalo. Vui lòng thử lại.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("userId", zaloUser.id);
      formData.append("displayName", zaloUser.name || "");
      formData.append("contact", trimmedContact);
      if (title.trim()) formData.append("title", title.trim());
      formData.append("content", content.trim());
      if (categoryId) formData.append("categoryId", categoryId);
      if (address) formData.append("address", address);
      // Toạ độ chỉ gửi khi dùng "Vị trí hiện tại" — tự nhập thì chỉ gửi địa chỉ chữ.
      if (locationMode === "auto" && coords) {
        formData.append("lat", coords.lat);
        formData.append("lng", coords.lng);
      }

      for (const img of images) {
        const blob = await fetch(img.previewUrl).then((r) => r.blob());
        formData.append("images", blob, "photo.jpg");
      }

      const res = await fetch(`${API_BASE_URL}/api/public/feedbacks`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gửi phản ánh thất bại");

      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCategoryId("");
    setContact(linkedPhone);
    setTitle("");
    setContent("");
    setLocationMode("auto");
    setGpsAddress("");
    setManualAddress("");
    setCoords(null);
    setLocationError("");
    setImages([]);
    setFieldErrors({});
    setError("");
    setSubmitted(false);
  };

  const goBack = () => navigate(-1);
  const goMine = () => navigate("/phan-anh-cua-toi");

  if (submitted) {
    const selectedCategory = categories.find((cat) => cat._id === categoryId);
    return (
      <Page className="rf-page">
        <Hero title="Đã tiếp nhận phản ánh" sub="Cảm ơn bạn đã chung tay xây dựng quê hương." onBack={goBack} />
        <main className="rf-main">
          <section className="rf-card">
            <div className="rf-done">
              <span className="rf-done__ic"><Ico d={I.check} size={26} width={2.6} /></span>
              <p>
                Mã tra cứu do hệ thống 1022 cấp sẽ được nhắn cho bạn qua Zalo ngay khi tiếp nhận,
                cùng phản hồi của {n.office}.
              </p>
            </div>
          </section>

          <section className="rf-card">
            <div className="rf-card__head"><h2>Thông tin phản ánh</h2></div>
            <dl className="rf-summary">
              <div><dt>Mã phản ánh</dt><dd className="rf-c-deep">Sẽ gửi qua Zalo</dd></div>
              <div><dt>Liên hệ</dt><dd>{contact}</dd></div>
              {selectedCategory && <div><dt>Lĩnh vực</dt><dd>{selectedCategory.name}</dd></div>}
              {title.trim() && <div className="is-block"><dt>Tiêu đề</dt><dd>{title.trim()}</dd></div>}
              <div className="is-block"><dt>Nội dung</dt><dd>{content}</dd></div>
              {address && <div className="is-block"><dt>Địa chỉ</dt><dd>{address}</dd></div>}
              {images.length > 0 && <div><dt>Hình ảnh</dt><dd>{images.length} ảnh đính kèm</dd></div>}
            </dl>
          </section>

          <button type="button" className="rf-submit" onClick={goMine}>
            Theo dõi phản ánh của tôi
            <Ico d={I.clock} size={20} width={2.2} />
          </button>
          <button type="button" className="rf-secondary" onClick={resetForm}>
            Gửi phản ánh khác
          </button>
        </main>
      </Page>
    );
  }

  return (
    <Page className="rf-page">
      <Hero
        title="Phản ánh – Kiến nghị"
        sub="Chia sẻ vấn đề bạn gặp phải để được tiếp nhận và xử lý."
        onBack={goBack}
        onMine={goMine}
      />

      <main className="rf-main">
        <form className="rf-form" noValidate onSubmit={handleSubmit}>
          {/* 1. Lĩnh vực */}
          <section className="rf-card">
            <div className="rf-card__head"><div className="rf-step">1</div><h2>Bạn phản ánh về lĩnh vực nào?</h2></div>
            {categories.length > 0 ? (
              <div className="rf-cats" role="radiogroup" aria-label="Lĩnh vực">
                {categories.map((cat) => {
                  const on = categoryId === cat._id;
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className="rf-cat"
                      onClick={() => setCategoryId(on ? "" : cat._id)}
                    >
                      <div className="rf-cat__ic"><Ico d={categoryIcon(cat.name)} /></div>
                      <span>{cat.name}</span>
                      <div className="rf-cat__tick"><Ico d={I.check} size={12} width={3.2} /></div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rf-note">Đang tải danh sách lĩnh vực…</div>
            )}
          </section>

          {/* 2. Nội dung */}
          <section className="rf-card">
            <div className="rf-card__head"><div className="rf-step">2</div><h2>Nội dung phản ánh</h2></div>
            <div className="rf-field">
              <label htmlFor="rf-title">Tiêu đề <span className="rf-opt">(không bắt buộc)</span></label>
              <div className="rf-input-wrap">
                <span className="rf-input-wrap__ic"><Ico d={I.pen} size={20} /></span>
                <input
                  id="rf-title"
                  className="rf-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Đèn đường hỏng tại thôn…"
                  maxLength={120}
                />
              </div>
            </div>
            <div className={`rf-field${fieldErrors.content ? " is-invalid" : ""}`}>
              <label htmlFor="rf-content">Mô tả chi tiết <span className="rf-req">*</span></label>
              <textarea
                id="rf-content"
                className="rf-input rf-textarea"
                rows={5}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (fieldErrors.content) setFieldErrors((f) => ({ ...f, content: "" }));
                }}
                placeholder="Điều gì đang xảy ra? Từ khi nào? Ảnh hưởng đến ai?"
              />
              {fieldErrors.content && <div className="rf-error">{fieldErrors.content}</div>}
              <div className="rf-note"><Ico d={I.info} size={14} width={2} />Mô tả càng rõ, phản ánh càng được xử lý nhanh.</div>
            </div>
          </section>

          {/* 3. Vị trí & hình ảnh */}
          <section className="rf-card">
            <div className="rf-card__head"><div className="rf-step">3</div><h2>Vị trí &amp; hình ảnh</h2><div className="rf-hint">Không bắt buộc</div></div>

            <div className="rf-seg" role="tablist" aria-label="Cách nhập địa chỉ">
              <button type="button" role="tab" aria-selected={locationMode === "auto"} onClick={() => switchMode("auto")}>
                <Ico d={I.target} size={18} width={2} />Vị trí hiện tại
              </button>
              <button type="button" role="tab" aria-selected={locationMode === "manual"} onClick={() => switchMode("manual")}>
                <Ico d={I.pen} size={18} width={2} />Tự nhập
              </button>
            </div>

            {locationMode === "auto" ? (
              <div className="rf-loc">
                <div className="rf-loc__ic"><Ico d={I.pin} /></div>
                <div className="rf-loc__text">
                  <b>{locationLoading ? "Đang lấy vị trí…" : coords ? gpsAddress || "Đã ghim vị trí" : "Chưa có vị trí"}</b>
                  {locationError ? (
                    <small className="rf-loc__err">{locationError}</small>
                  ) : (
                    <small>
                      {coords ? `GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : "Ghim nơi xảy ra sự việc theo GPS của máy"}
                    </small>
                  )}
                </div>
                <button type="button" className="rf-dark-btn" onClick={handleAutoLocation} disabled={locationLoading}>
                  {locationLoading ? "…" : coords ? "Lấy lại" : "Lấy vị trí"}
                </button>
              </div>
            ) : (
              <div className="rf-field">
                <label htmlFor="rf-address">Địa chỉ</label>
                <input
                  id="rf-address"
                  className="rf-input"
                  type="text"
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="Số nhà, đường, thôn/tổ…"
                />
              </div>
            )}

            <div className="rf-divider" />

            <div className="rf-row-between">
              <div className="rf-subtitle">Hình ảnh minh hoạ</div>
              <div className="rf-count">{images.length}/{MAX_IMAGES} ảnh</div>
            </div>
            <div className="rf-photos">
              {images.length < MAX_IMAGES && (
                <button type="button" className="rf-add-photo" aria-label="Thêm ảnh" onClick={handleChooseImage}>
                  <Ico d={I.camera} />
                  <span>Thêm</span>
                </button>
              )}
              {images.map((img, i) => (
                <div key={img.previewUrl} className="rf-slot is-filled">
                  <img src={img.previewUrl} alt={`Ảnh ${i + 1}`} />
                  <button type="button" className="rf-slot__rm" aria-label={`Xoá ảnh ${i + 1}`} onClick={() => removeImage(i)}>×</button>
                </div>
              ))}
              {Array.from({ length: Math.max(0, MAX_IMAGES - 1 - images.length) }).map((_, i) => (
                <div key={`empty-${i}`} className="rf-slot" aria-hidden="true" />
              ))}
            </div>
          </section>

          {/* 4. Liên hệ */}
          <section className="rf-card">
            <div className="rf-card__head"><div className="rf-step">4</div><h2>Thông tin liên hệ</h2></div>
            <div className={`rf-field${fieldErrors.contact ? " is-invalid" : ""}`}>
              <label htmlFor="rf-phone">Số điện thoại <span className="rf-req">*</span></label>
              <div className="rf-input-wrap">
                <span className="rf-input-wrap__ic"><Ico d={I.phone} size={20} /></span>
                <input
                  id="rf-phone"
                  className="rf-input rf-input--phone"
                  type="tel"
                  inputMode="tel"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (fieldErrors.contact) setFieldErrors((f) => ({ ...f, contact: "" }));
                  }}
                  placeholder="0912 345 678"
                />
              </div>
              {fieldErrors.contact && <div className="rf-error">{fieldErrors.contact}</div>}
              <div className="rf-note">
                {linkedPhone && contact === linkedPhone
                  ? "Lấy từ tài khoản Zalo đã liên kết — bạn có thể sửa nếu cần."
                  : "Dùng để thông báo kết quả xử lý cho bạn."}
              </div>
            </div>
          </section>

          {error && <div className="rf-alert" role="alert">{error}</div>}

          <button type="submit" className="rf-submit" disabled={submitting}>
            {submitting ? "Đang gửi…" : "Gửi phản ánh"}
            {!submitting && <Ico d={I.send} size={20} width={2.2} />}
          </button>
        </form>
      </main>

      <div className={`rf-toast${toast ? " is-show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </Page>
  );
};

export default ReportFormPage;
