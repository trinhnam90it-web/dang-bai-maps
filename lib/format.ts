export const TZ = "Asia/Ho_Chi_Minh";

export function fmtTime(d: Date | string | null): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(d));
}

export const STATUS_LABEL: Record<string, string> = {
  pending_approval: "Chờ duyệt",
  scheduled: "Đã hẹn giờ",
  publishing: "Đang đăng",
  published: "Đã đăng",
  failed: "Lỗi",
  rejected: "Bị từ chối",
};

export const CTA_LABEL: Record<string, string> = {
  CALL: "Gọi ngay",
  LEARN_MORE: "Tìm hiểu thêm",
  ORDER: "Đặt hàng",
  SHOP: "Mua sắm",
  BOOK: "Đặt lịch",
  SIGN_UP: "Đăng ký",
};
