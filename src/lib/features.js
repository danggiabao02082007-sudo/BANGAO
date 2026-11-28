// Bật/tắt mục trên giao diện. Mã nguồn và dữ liệu của mục tắt vẫn giữ nguyên, đổi lại `true` là hiện lại.
export const FEATURES = {
  purchase: false,   // 🚚 Nhập hàng: menu + nút ở Tổng quan (tạm ẩn 28/11/2026 theo yêu cầu chủ cửa hàng)
  cashIn: false,     // 💵 Ghi thu: nút ở Tổng quan + ô "Ghi thu khác" ở trang Thu chi & công nợ (tạm ẩn 28/11/2026)
  favorites: false,  // ⭐ Hay bán ở trang Bán hàng (đếm trên từng máy) — đã gỡ 28/11/2026 theo yêu cầu, bán hàng như cũ
};
