export type ProfileForm = {
  full_name?: string;
  email?: string;
  phone?: string;
  company?: string;
  role?: string;
};

export function isValidEmail(email?: string) {
  const value = String(email || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function normalizeVietnamPhone(phone?: string) {
  return String(phone || "").replace(/[^\d+]/g, "").trim();
}

export function isValidVietnamPhone(phone?: string) {
  const value = normalizeVietnamPhone(phone);
  return /^(\+84|84|0)(3|5|7|8|9)\d{8}$/.test(value);
}

export function validateProfileForm(profile: ProfileForm) {
  const errors: Record<string, string> = {};

  if (!String(profile.full_name || "").trim()) errors.full_name = "Vui lòng nhập họ tên.";
  if (!isValidEmail(profile.email)) errors.email = "Email không đúng định dạng.";
  if (!isValidVietnamPhone(profile.phone)) errors.phone = "Số điện thoại không đúng định dạng Việt Nam.";
  if (!String(profile.company || "").trim()) errors.company = "Vui lòng nhập đơn vị/doanh nghiệp.";
  if (!String(profile.role || "").trim()) errors.role = "Vui lòng nhập vai trò.";

  return {
    ok: Object.keys(errors).length === 0,
    errors,
  };
}

export function daysSince(dateString?: string | null) {
  if (!dateString) return 0;

  const started = new Date(dateString).getTime();
  if (Number.isNaN(started)) return 0;

  return Math.floor((Date.now() - started) / (24 * 60 * 60 * 1000));
}

export function shouldRequireProfileUpdate(firstSeenAt?: string | null, profileCompletedAt?: string | null) {
  // TODO: Tạm tắt để test app — bật lại khi production
  // if (profileCompletedAt) return false;
  // return daysSince(firstSeenAt) >= 3;
  return false;
}
