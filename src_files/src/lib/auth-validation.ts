import { isValidEmail, isValidVietnamPhone } from "@/lib/profile-validation";

export function validateLoginInput(input: { email?: string; password?: string }) {
  const errors: Record<string, string> = {};

  if (!isValidEmail(input.email)) errors.email = "Email không đúng định dạng.";
  if (!String(input.password || "").trim()) errors.password = "Vui lòng nhập mật khẩu.";

  return { ok: Object.keys(errors).length === 0, errors };
}

export function validateRegisterInput(input: { email?: string; phone?: string; password?: string; confirm_password?: string }) {
  const errors: Record<string, string> = {};

  if (!isValidEmail(input.email)) errors.email = "Email không đúng định dạng.";
  if (input.phone && !isValidVietnamPhone(input.phone)) errors.phone = "Số điện thoại không đúng định dạng.";
  if (String(input.password || "").length < 8) errors.password = "Mật khẩu cần tối thiểu 8 ký tự.";
  if (input.confirm_password !== input.password) errors.confirm_password = "Mật khẩu xác nhận chưa khớp.";

  return { ok: Object.keys(errors).length === 0, errors };
}
