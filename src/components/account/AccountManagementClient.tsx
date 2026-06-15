
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CalendarIcon, CheckIcon, ClockIcon, FolderIcon, PenIcon, SparklesIcon, TagIcon, UsersIcon } from "@/components/ui/AppIcons";
import { daysSince, isValidEmail, isValidVietnamPhone, validateProfileForm } from "@/lib/profile-validation";

const FIRST_SEEN_KEY = "ai_content_first_seen_at";
const PROFILE_KEY = "ai_content_user_profile";
const PROFILE_COMPLETED_KEY = "ai_content_profile_completed_at";

type AccountTab = "profile" | "sub_accounts" | "activity" | "settings";

type ProfileState = {
  full_name: string;
  email: string;
  phone: string;
  company: string;
  role: string;
};

type SubAccount = {
  name: string;
  email: string;
  role: string;
  status: "active" | "pending" | "locked";
};

const EMPTY_PROFILE: ProfileState = {
  full_name: "",
  email: "",
  phone: "",
  company: "",
  role: "",
};

const SAMPLE_ACTIVITY = [
  { title: "Cập nhật lịch đăng", time: "Hôm nay", detail: "Thay đổi thời gian đăng trong Calendar tuần" },
  { title: "Lưu content mới", time: "Gần đây", detail: "Tạo nội dung từ Content Studio" },
  { title: "Đồng bộ Master Content", time: "Gần đây", detail: "Cập nhật dữ liệu nền cho AI" },
];

function tabButton(active: boolean) {
  return active
    ? "bg-slate-950 text-white shadow-lg shadow-slate-950/15"
    : "border border-slate-200 bg-white text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50";
}

export default function AccountManagementClient() {
  const [tab, setTab] = useState<AccountTab>("profile");
  const [profile, setProfile] = useState<ProfileState>(EMPTY_PROFILE);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [firstSeenAt, setFirstSeenAt] = useState("");
  const [subAccounts, setSubAccounts] = useState<SubAccount[]>([
    { name: "Content Member", email: "member@example.com", role: "Content", status: "pending" },
  ]);
  const [subForm, setSubForm] = useState({ name: "", email: "", role: "Content" });
  const [subError, setSubError] = useState("");

  useEffect(() => {
    let firstSeen = localStorage.getItem(FIRST_SEEN_KEY);
    if (!firstSeen) {
      firstSeen = new Date().toISOString();
      localStorage.setItem(FIRST_SEEN_KEY, firstSeen);
    }
    setFirstSeenAt(firstSeen);

    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return;

    try {
      setProfile({ ...EMPTY_PROFILE, ...JSON.parse(raw) });
    } catch {
      setProfile(EMPTY_PROFILE);
    }
  }, []);

  const profileValid = useMemo(() => validateProfileForm(profile).ok, [profile]);
  const emailOk = isValidEmail(profile.email);
  const phoneOk = isValidVietnamPhone(profile.phone);
  const usageDays = daysSince(firstSeenAt);
  const usageText = firstSeenAt ? `Đã sử dụng ${usageDays + 1} ngày` : "Đang ghi nhận thời gian sử dụng";

  function updateProfile(key: keyof ProfileState, value: string) {
    setProfile((previous) => ({ ...previous, [key]: value }));
    setProfileErrors((previous) => ({ ...previous, [key]: "" }));
    setMessage("");
  }

  function saveProfile() {
    const validation = validateProfileForm(profile);
    if (!validation.ok) {
      setProfileErrors(validation.errors);
      setMessage("");
      return;
    }

    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(PROFILE_COMPLETED_KEY, new Date().toISOString());
    setProfileErrors({});
    setMessage("Đã lưu thông tin thành công.");
  }

  function createSubAccount() {
    setSubError("");
    if (!subForm.name.trim()) {
      setSubError("Vui lòng nhập tên tài khoản con.");
      return;
    }
    if (!isValidEmail(subForm.email)) {
      setSubError("Email tài khoản con không đúng định dạng.");
      return;
    }

    setSubAccounts((previous) => [
      { name: subForm.name.trim(), email: subForm.email.trim(), role: subForm.role, status: "pending" },
      ...previous,
    ]);
    setSubForm({ name: "", email: "", role: "Content" });
    setMessage("Đã tạo tài khoản con ở trạng thái chờ cấp quyền.");
  }

  return (
    <main className="px-3 py-4">
      <div className="overflow-hidden rounded-[34px] border border-white/70 bg-white shadow-[0_25px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.12),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_24%)] px-6 py-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
            <UsersIcon className="h-4 w-4" /> Trung tâm tài khoản
          </div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">Quản lý tài khoản và cài đặt</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
            Tài khoản chính được tạo và cấp quyền sẽ hoạt động. Tài khoản con chỉ được sử dụng khi đã được tài khoản chính cấp quyền.
          </p>
        </div>

        <div className="p-6">
          {message ? <div className="mb-4 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><span>{message}</span><button type="button" onClick={() => setMessage('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button></div> : null}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Thời gian sử dụng</div>
              <div className="mt-1 text-lg font-bold text-slate-950">{usageText}</div>
            </div>
            <div className="text-sm text-slate-500">
              Sau 3 ngày chưa hoàn thiện hồ sơ, hệ thống sẽ yêu cầu cập nhật thông tin.
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Tài khoản chính", value: profileValid ? "Đã xác thực" : "Cần cập nhật", icon: <CheckIcon className="h-5 w-5" key="a" />, gradient: profileValid ? "from-emerald-600 to-teal-600" : "from-amber-500 to-orange-500", action: () => setTab("profile") },
              { label: "Tài khoản con", value: subAccounts.length, icon: <UsersIcon className="h-5 w-5" key="b" />, gradient: "from-blue-600 to-indigo-600", action: () => setTab("sub_accounts") },
              { label: "Kênh & API", value: "Cài đặt", icon: <SparklesIcon className="h-5 w-5" key="c" />, gradient: "from-violet-600 to-purple-600", action: () => setTab("settings") },
              { label: "Hoạt động", value: SAMPLE_ACTIVITY.length, icon: <ClockIcon className="h-5 w-5" key="d" />, gradient: "from-slate-700 to-slate-500", action: () => setTab("activity") },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={card.action}
                className="overflow-hidden rounded-[26px] border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                <div className={`h-1.5 bg-gradient-to-r ${card.gradient}`} />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-slate-500">{card.label}</span>
                    <span className={`inline-flex rounded-2xl bg-gradient-to-r ${card.gradient} p-2 text-white shadow-sm`}>{card.icon}</span>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-950">{String(card.value)}</div>
                  <div className="mt-2 text-xs font-semibold text-slate-400">Bấm để mở mục tương ứng</div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {[
              ["profile", "Thông tin tài khoản", <UsersIcon className="h-4 w-4" key="p" />],
              ["sub_accounts", "Tạo tài khoản con", <PenIcon className="h-4 w-4" key="s" />],
              ["activity", "Lịch sử hoạt động", <ClockIcon className="h-4 w-4" key="a" />],
              ["settings", "Cài đặt", <TagIcon className="h-4 w-4" key="c" />],
            ].map(([key, label, icon]) => (
              <button
                key={String(key)}
                type="button"
                onClick={() => setTab(key as AccountTab)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${tabButton(tab === key)}`}
              >
                {icon}{label}
              </button>
            ))}
          </div>

          {tab === "profile" ? (
            <section className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
              <div className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-xl font-bold text-slate-950">Thông tin tài khoản chính</h2>
                <p className="mt-1 text-sm text-slate-500">Cập nhật email, số điện thoại và thông tin vận hành.</p>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Họ tên
                    <input value={profile.full_name} onChange={(event) => updateProfile("full_name", event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
                    {profileErrors.full_name ? <span className="text-xs text-red-600">{profileErrors.full_name}</span> : null}
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Email
                    <input value={profile.email} onChange={(event) => updateProfile("email", event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" placeholder="name@example.com" />
                    {profileErrors.email ? <span className="text-xs text-red-600">{profileErrors.email}</span> : null}
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Số điện thoại
                    <input value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" placeholder="0987654321" />
                    {profileErrors.phone ? <span className="text-xs text-red-600">{profileErrors.phone}</span> : null}
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Đơn vị / Doanh nghiệp
                    <input value={profile.company} onChange={(event) => updateProfile("company", event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
                    {profileErrors.company ? <span className="text-xs text-red-600">{profileErrors.company}</span> : null}
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700 md:col-span-2">
                    Vai trò
                    <input value={profile.role} onChange={(event) => updateProfile("role", event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" placeholder="Founder / Marketing / Admin / Content..." />
                    {profileErrors.role ? <span className="text-xs text-red-600">{profileErrors.role}</span> : null}
                  </label>
                </div>

                <button type="button" onClick={saveProfile} className="mt-5 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5">Lưu thông tin</button>
              </div>

              <aside className="rounded-[30px] border border-slate-200 bg-slate-50 p-5">
                <h2 className="text-lg font-bold text-slate-950">Trạng thái tài khoản</h2>
                <div className="mt-4 grid gap-3">
                  <div className={`rounded-2xl border px-4 py-3 ${emailOk ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold"><CheckIcon className={`h-4 w-4 ${emailOk ? "text-emerald-600" : "text-slate-400"}`} /> Email hợp lệ</div>
                    <p className="mt-1 text-xs text-slate-500">Ví dụ: name@example.com</p>
                  </div>
                  <div className={`rounded-2xl border px-4 py-3 ${phoneOk ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold"><CheckIcon className={`h-4 w-4 ${phoneOk ? "text-emerald-600" : "text-slate-400"}`} /> Số điện thoại hợp lệ</div>
                    <p className="mt-1 text-xs text-slate-500">Chấp nhận 03/05/07/08/09 hoặc +84.</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">Thông tin hợp lệ giúp phân quyền, đồng bộ dữ liệu và bảo vệ tài khoản khi vận hành nhiều kênh.</div>
                </div>
              </aside>
            </section>
          ) : null}

          {tab === "sub_accounts" ? (
            <section className="mt-5 grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
              <div className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-xl font-bold text-slate-950">Tạo tài khoản con</h2>
                <p className="mt-1 text-sm text-slate-500">Tài khoản con cần được tài khoản chính cấp quyền trước khi hoạt động.</p>
                {subError ? <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{subError}</div> : null}
                <div className="mt-5 grid gap-4">
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">Tên tài khoản con<input value={subForm.name} onChange={(event) => setSubForm((prev) => ({ ...prev, name: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" /></label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">Email<input value={subForm.email} onChange={(event) => setSubForm((prev) => ({ ...prev, email: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" placeholder="member@example.com" /></label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">Vai trò<select value={subForm.role} onChange={(event) => setSubForm((prev) => ({ ...prev, role: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"><option>Content</option><option>Editor</option><option>Viewer</option><option>Operator</option></select></label>
                </div>
                <button type="button" onClick={createSubAccount} className="mt-5 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5">Tạo tài khoản con</button>
              </div>

              <div className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4 text-lg font-bold text-slate-950">Danh sách tài khoản con</div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Tên</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Vai trò</th><th className="px-5 py-3">Trạng thái</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">{subAccounts.map((account, index) => <tr key={`${account.email}-${index}`}><td className="px-5 py-4 font-semibold text-slate-800">{account.name}</td><td className="px-5 py-4 text-slate-600">{account.email}</td><td className="px-5 py-4 text-slate-600">{account.role}</td><td className="px-5 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{account.status}</span></td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            </section>
          ) : null}

          {tab === "activity" ? (
            <section className="mt-5 rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-xl font-bold text-slate-950">Lịch sử hoạt động</h2>
              <div className="mt-5 grid gap-3">
                {SAMPLE_ACTIVITY.map((item) => <div key={item.title} className="flex gap-4 rounded-3xl border border-slate-100 bg-slate-50 p-4"><span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white"><ClockIcon className="h-5 w-5" /></span><div><div className="font-bold text-slate-900">{item.title}</div><div className="mt-1 text-sm text-slate-500">{item.detail}</div><div className="mt-2 text-xs font-semibold text-slate-400">{item.time}</div></div></div>)}
              </div>
            </section>
          ) : null}

          {tab === "settings" ? (
            <section className="mt-5 grid gap-5 xl:grid-cols-2">
              <Link href="/channels" className="group rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                <div className="flex items-start justify-between gap-4"><div><div className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">Cài đặt</div><h2 className="mt-3 text-xl font-bold text-slate-950">Cài đặt kênh</h2><p className="mt-2 text-sm leading-6 text-slate-500">Quản lý tên kênh, nền tảng, ID, token, trạng thái active và sheet đồng bộ.</p></div><span className="rounded-2xl bg-blue-600 p-3 text-white"><FolderIcon className="h-5 w-5" /></span></div>
              </Link>
              <Link href="/account/api-keys" className="group rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
                <div className="flex items-start justify-between gap-4"><div><div className="inline-flex rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">Cài đặt</div><h2 className="mt-3 text-xl font-bold text-slate-950">Mã API</h2><p className="mt-2 text-sm leading-6 text-slate-500">Quản lý OpenAI, Claude, Gemini và API bên thứ 3; chọn model mặc định cho toàn hệ thống.</p></div><span className="rounded-2xl bg-violet-600 p-3 text-white"><SparklesIcon className="h-5 w-5" /></span></div>
              </Link>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
