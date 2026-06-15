"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { shouldRequireProfileUpdate, validateProfileForm } from "@/lib/profile-validation";

const FIRST_SEEN_KEY = "ai_content_first_seen_at";
const PROFILE_KEY = "ai_content_user_profile";
const PROFILE_COMPLETED_KEY = "ai_content_profile_completed_at";

function isProfilePage() {
  if (typeof window === "undefined") return false;
  return window.location.pathname.includes("/account/profile");
}

export default function ProfileCompletionGuard() {
  const [required, setRequired] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const firstSeen = localStorage.getItem(FIRST_SEEN_KEY);

    if (!firstSeen) {
      localStorage.setItem(FIRST_SEEN_KEY, new Date().toISOString());
      setMounted(true);
      return;
    }

    const profileRaw = localStorage.getItem(PROFILE_KEY);
    const profileCompletedAt = localStorage.getItem(PROFILE_COMPLETED_KEY);
    let profile = {};

    try {
      profile = profileRaw ? JSON.parse(profileRaw) : {};
    } catch {
      profile = {};
    }

    const validProfile = validateProfileForm(profile).ok;

    setRequired(
      !isProfilePage() &&
      shouldRequireProfileUpdate(firstSeen, validProfile ? profileCompletedAt : null)
    );
    setMounted(true);
  }, []);

  const show = useMemo(() => mounted && required, [mounted, required]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[99998] bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="mx-auto mt-20 max-w-xl rounded-[32px] border border-white/60 bg-white p-6 shadow-[0_30px_120px_rgba(15,23,42,0.25)]">
        <div className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          Cần hoàn thiện thông tin
        </div>

        <h2 className="mt-4 text-2xl font-bold text-slate-950">
          Vui lòng cập nhật thông tin cá nhân để tiếp tục sử dụng
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          Sau 3 ngày sử dụng, hệ thống cần xác nhận email, số điện thoại và thông tin cơ bản để bảo đảm dữ liệu vận hành chính xác.
        </p>

        <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          Email phải đúng định dạng, ví dụ: <strong>name@example.com</strong><br />
          Số điện thoại phải đúng định dạng Việt Nam, ví dụ: <strong>0987654321</strong>
        </div>

        <Link
          href="/account/profile"
          className="mt-6 inline-flex rounded-2xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5"
        >
          Cập nhật ngay
        </Link>
      </div>
    </div>
  );
}
