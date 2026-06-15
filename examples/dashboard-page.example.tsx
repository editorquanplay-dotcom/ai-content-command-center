"use client";

import UserWorkspaceShell from "@/components/layout/UserWorkspaceShell";
import MasterContentDashboardReview from "@/components/master-content/MasterContentDashboardReview";

const recentDates = ["03-06", "04-06", "05-06", "06-06", "07-06", "08-06", "09-06"];

export default function DashboardPage() {
  return (
    <UserWorkspaceShell>
      <main className="mx-auto max-w-none rounded-none bg-transparent px-3 py-4">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard tổng quan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi nội dung, lịch đăng, kênh đăng, Master Content và thời gian sử dụng.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm text-slate-500">Nội dung đã tạo</div>
            <div className="mt-3 text-3xl font-bold">0</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm text-slate-500">Đã lên lịch</div>
            <div className="mt-3 text-3xl font-bold">0</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm text-slate-500">Draft</div>
            <div className="mt-3 text-3xl font-bold">0</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm text-slate-500">Thời gian sử dụng</div>
            <div className="mt-3 text-3xl font-bold">0 giờ</div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Tỷ lệ trạng thái nội dung</h2>
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              Chưa có dữ liệu nội dung
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Nội dung tạo theo ngày</h2>
            <div className="mt-4 h-64 rounded-xl border border-dashed border-slate-200 p-4">
              <div className="flex h-full items-end justify-between gap-3 text-sm text-slate-500">
                {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => (
                  <div key={day} className="flex h-full flex-1 flex-col justify-end">
                    <div className="h-[1px] w-full bg-slate-200" />
                    <div className="mt-2 text-center">{day}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Lịch đăng gần nhất</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-7">
            {recentDates.map((date) => (
              <div key={date} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-semibold">{date}</div>
                <div className="mt-3 text-sm text-slate-500">0 bài</div>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-5">
          <MasterContentDashboardReview />
        </div>
      </main>
    </UserWorkspaceShell>
  );
}
