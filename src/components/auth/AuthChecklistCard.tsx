"use client";

import { CheckIcon } from "@/components/ui/AppIcons";

export default function AuthChecklistCard() {
  return (
    <aside className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-950">Chuẩn đăng ký / đăng nhập</h2>

      <div className="mt-4 grid gap-3 text-sm text-slate-600">
        {[
          "Email phải đúng định dạng.",
          "Số điện thoại, nếu có, phải đúng định dạng Việt Nam.",
          "Mật khẩu tối thiểu 8 ký tự.",
          "Thông tin cá nhân cần hoàn thiện sau 3 ngày sử dụng.",
        ].map((item) => (
          <div key={item} className="flex gap-3 rounded-2xl bg-slate-50 px-4 py-3">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
