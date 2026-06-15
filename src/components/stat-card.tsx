export function StatCard({ title, value, note }: { title: string; value: string | number; note?: string }) {
  return (
    <div className="card p-5">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="text-2xl font-bold mt-2">{value}</div>
      {note ? <div className="text-xs text-slate-400 mt-1">{note}</div> : null}
    </div>
  );
}
