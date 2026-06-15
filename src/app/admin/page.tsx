import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [users, leads, logs] = await Promise.all([
    prisma.user.count(),
    prisma.cRMLead.count(),
    prisma.activityLog.count(),
  ]);
  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">CRM/Admin chủ phần mềm</h1>
        <div className="grid grid-cols-3 gap-4">
          <StatCard title="Tổng tài khoản" value={users} />
          <StatCard title="Lead CRM" value={leads} />
          <StatCard title="Activity logs" value={logs} />
        </div>
        <div className="card p-5">
          <h3 className="font-semibold">Pipeline CRM</h3>
          <p className="text-slate-500 text-sm mt-2">Lead mới → Đã liên hệ → Demo → Dùng thử → Báo giá → Đã mua → Chăm sóc → Rủi ro rời bỏ.</p>
        </div>
      </div>
    </AppShell>
  );
}
