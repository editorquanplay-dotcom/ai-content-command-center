"use client";

import { useEffect, useState } from "react";
import { isValidEmail, isValidVietnamPhone, validateProfileForm } from "@/lib/profile-validation";
import { CheckIcon, UsersIcon } from "@/components/ui/AppIcons";

const PROFILE_KEY = "ai_content_user_profile";
const PROFILE_COMPLETED_KEY = "ai_content_profile_completed_at";

type ProfileFormState = {
  full_name: string;
  email: string;
  phone: string;
  company: string;
  role: string;
};

const EMPTY_FORM: ProfileFormState = {
  full_name: "",
  email: "",
  phone: "",
  company: "",
  role: "",
};

export default function ProfilePageClient() {
  const [form, setForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem(PROFILE_KEY);

    if (!raw) return;

    try {
      const parsed = JSON.parse(raw);
      setForm({ ...EMPTY_FORM, ...parsed });
    } catch {
      setForm(EMPTY_FORM);
    }
  }, []);

  function update(key: keyof ProfileFormState, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: "" }));
    setMessage("");
  }

  function saveProfile() {
    const validation = validateProfileForm(form);

    if (!validation.ok) {
      setErrors(validation.errors);
      setMessage("");
      return;
    }

    localStorage.setItem(PROFILE_KEY, JSON.stringify(form));
    localStorage.setItem(PROFILE_COMPLETED_KEY, new Date().toISOString());
    setMessage("Đã cập nhật thông tin thành công.");
    setErrors({});
  }

  const emailOk = isValidEmail(form.email);
  const phoneOk = isValidVietnamPhone(form.phone);

  return (
    <main className="px-3 py-4">
      <div className="overflow-hidden rounded-[34px] border border-white/70 bg-white shadow-[0_25px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.12),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_24%)] px-6 py-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
            <UsersIcon className="h-4 w-4" /> Tài khoản cá nhân
          </div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">Thông tin cá nhân</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
            Hoàn thiện thông tin để hệ thống cá nhân hóa trải nghiệm, kiểm tra định dạng email và số điện thoại trước khi lưu.
          </p>
        </div>

        <div className="grid gap-5 p-6 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
            {message ? (
              <div className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {message}
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                Họ tên
                <input
                  value={form.full_name}
                  onChange={(event) => update("full_name", event.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  placeholder="Nhập họ tên"
                />
                {errors.full_name ? <span className="text-xs text-red-600">{errors.full_name}</span> : null}
              </label>

              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                Email
                <input
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  placeholder="name@example.com"
                />
                {errors.email ? <span className="text-xs text-red-600">{errors.email}</span> : null}
              </label>

              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                Số điện thoại
                <input
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  placeholder="0987654321"
                />
                {errors.phone ? <span className="text-xs text-red-600">{errors.phone}</span> : null}
              </label>

              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                Đơn vị / Doanh nghiệp
                <input
                  value={form.company}
                  onChange={(event) => update("company", event.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  placeholder="Tên đơn vị"
                />
                {errors.company ? <span className="text-xs text-red-600">{errors.company}</span> : null}
              </label>

              <label className="grid gap-2 text-sm font-semibold text-slate-700 md:col-span-2">
                Vai trò
                <input
                  value={form.role}
                  onChange={(event) => update("role", event.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  placeholder="Founder / Marketing / Admin / Content..."
                />
                {errors.role ? <span className="text-xs text-red-600">{errors.role}</span> : null}
              </label>
            </div>

            <button
              type="button"
              onClick={saveProfile}
              className="mt-5 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5"
            >
              Lưu thông tin
            </button>
          </section>

          <aside className="rounded-[30px] border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-lg font-bold text-slate-950">Kiểm tra định dạng</h2>

            <div className="mt-4 grid gap-3">
              <div className={`rounded-2xl border px-4 py-3 ${emailOk ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CheckIcon className={`h-4 w-4 ${emailOk ? "text-emerald-600" : "text-slate-400"}`} />
                  Email
                </div>
                <p className="mt-1 text-xs text-slate-500">Ví dụ đúng: name@example.com</p>
              </div>

              <div className={`rounded-2xl border px-4 py-3 ${phoneOk ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CheckIcon className={`h-4 w-4 ${phoneOk ? "text-emerald-600" : "text-slate-400"}`} />
                  Số điện thoại
                </div>
                <p className="mt-1 text-xs text-slate-500">Chấp nhận: 09xxxxxxxx, 03xxxxxxxx, +84xxxxxxxxx</p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">
              Sau 3 ngày sử dụng, nếu chưa hoàn thiện thông tin, hệ thống sẽ yêu cầu cập nhật trước khi tiếp tục thao tác.
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
