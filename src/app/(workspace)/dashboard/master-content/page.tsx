import MasterContentInlineTable from "@/components/master-content/MasterContentInlineTable";

export default function DashboardMasterContentPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <div className="text-sm font-medium text-slate-500">Dashboard</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Master Content</h1>
          <p className="mt-2 max-w-4xl text-sm text-slate-600">
            Xem, chỉnh sửa nhanh và đồng bộ dữ liệu Master Content về Google Sheet.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 py-6">
        <MasterContentInlineTable title="Master Content trên Dashboard" />
      </div>
    </main>
  );
}
