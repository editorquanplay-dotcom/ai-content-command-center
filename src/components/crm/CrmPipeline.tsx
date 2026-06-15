"use client";

import { useEffect, useState } from 'react';

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  age: number | null;
  gender: string | null;
  address: string | null;
  city: string | null;
  stage: string;
  source: string | null;
  tags: string[];
  totalSpent: number;
  orderCount: number;
  lastContactAt: string | null;
  notes: string | null;
  purchases: { id: string; productName: string; amount: number; purchaseAt: string }[];
  conversations: { id: string; pageName: string; lastMessage: string }[];
};

type StageInfo = { key: string; label: string; color: string; bg: string };
const STAGES: StageInfo[] = [
  { key: 'POTENTIAL', label: 'Tiềm năng', color: '#3B82F6', bg: 'bg-blue-50 border-blue-200' },
  { key: 'INTERESTED', label: 'Quan tâm', color: '#8B5CF6', bg: 'bg-purple-50 border-purple-200' },
  { key: 'BUYING', label: 'Đang mua', color: '#F59E0B', bg: 'bg-amber-50 border-amber-200' },
  { key: 'PURCHASED', label: 'Đã mua', color: '#10B981', bg: 'bg-emerald-50 border-emerald-200' },
  { key: 'LOYAL', label: 'Trung thành', color: '#06B6D4', bg: 'bg-cyan-50 border-cyan-200' },
  { key: 'LOST', label: 'Đã mất', color: '#EF4444', bg: 'bg-red-50 border-red-200' },
];

export default function CrmPipeline() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stats, setStats] = useState<{ stage: string; _count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'pipeline' | 'list'>('pipeline');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPurchase, setShowPurchase] = useState(false);

  const [form, setForm] = useState({ name: '', phone: '', email: '', age: '', gender: '', address: '', city: '', stage: 'POTENTIAL', source: 'manual', notes: '' });
  const [purchaseForm, setPurchaseForm] = useState({ product_name: '', amount: '', quantity: '1', notes: '' });

  async function load() {
    setLoading(true);
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/crm/customers${params}`);
      const data = await res.json();
      if (data.ok) {
        setCustomers(data.customers || []);
        setStats(data.stats || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function addCustomer() {
    const res = await fetch('/api/crm/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if ((await res.json()).ok) {
      setShowAddForm(false);
      setForm({ name: '', phone: '', email: '', age: '', gender: '', address: '', city: '', stage: 'POTENTIAL', source: 'manual', notes: '' });
      load();
    }
  }

  async function updateStage(id: string, stage: string) {
    await fetch('/api/crm/customers', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, stage }),
    });
    load();
  }

  async function addPurchase() {
    if (!selected) return;
    const res = await fetch('/api/crm/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: selected.id, ...purchaseForm }),
    });
    if ((await res.json()).ok) {
      setShowPurchase(false);
      setPurchaseForm({ product_name: '', amount: '', quantity: '1', notes: '' });
      load();
    }
  }

  function getStageCount(stage: string) {
    return stats.find((s) => s.stage === stage)?._count || 0;
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CRM Khách hàng</h1>
          <p className="mt-1 text-sm text-slate-500">Pipeline quản lý & chăm sóc khách hàng</p>
        </div>
        <div className="flex gap-2">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Tìm tên, SĐT, email..."
            className="w-52 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
          <button onClick={() => setView(view === 'pipeline' ? 'list' : 'pipeline')}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
            {view === 'pipeline' ? 'Danh sách' : 'Pipeline'}
          </button>
          <button onClick={() => setShowAddForm(true)}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            + Thêm KH
          </button>
        </div>
      </div>

      {/* Add form modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowAddForm(false)}>
          <div className="w-[500px] rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-lg font-semibold text-slate-900">Thêm khách hàng</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'name', label: 'Họ tên *', placeholder: 'Nguyễn Văn A' },
                { key: 'phone', label: 'SĐT', placeholder: '0912345678' },
                { key: 'email', label: 'Email', placeholder: 'email@example.com' },
                { key: 'age', label: 'Tuổi', placeholder: '25' },
                { key: 'address', label: 'Địa chỉ', placeholder: 'Quận 1' },
                { key: 'city', label: 'Thành phố', placeholder: 'TP.HCM' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-xs text-slate-500">{f.label}</label>
                  <input type="text" value={(form as any)[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
                </div>
              ))}
              <div>
                <label className="mb-1 block text-xs text-slate-500">Giới tính</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none">
                  <option value="">--</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Nguồn</label>
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none">
                  <option value="manual">Nhập tay</option>
                  <option value="messenger">Messenger</option>
                  <option value="ads">Quảng cáo</option>
                  <option value="organic">Organic</option>
                  <option value="referral">Giới thiệu</option>
                </select>
              </div>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs text-slate-500">Ghi chú</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setShowAddForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Hủy</button>
              <button onClick={addCustomer} disabled={!form.name} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">Lưu</button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-slate-400">Đang tải...</div>
      ) : view === 'pipeline' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const stageCustomers = customers.filter((c) => c.stage === stage.key);
            return (
              <div key={stage.key} className={`w-64 flex-shrink-0 rounded-2xl border ${stage.bg} p-3`}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: stage.color }} />
                    <span className="text-sm font-semibold text-slate-900">{stage.label}</span>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 shadow-sm">{getStageCount(stage.key)}</span>
                </div>
                <div className="space-y-2">
                  {stageCustomers.map((c) => (
                    <div key={c.id} onClick={() => setSelected(c)}
                      className="cursor-pointer rounded-xl bg-white p-3 text-sm shadow-sm transition hover:shadow-md border border-slate-100">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      {c.phone && <div className="mt-0.5 text-xs text-slate-500">{c.phone}</div>}
                      {c.totalSpent > 0 && (
                        <div className="mt-1 text-xs text-emerald-600">{Number(c.totalSpent).toLocaleString('vi-VN')} ₫ ({c.orderCount} đơn)</div>
                      )}
                      {c.source && <div className="mt-1 text-[10px] text-slate-400">{c.source}</div>}
                    </div>
                  ))}
                  {stageCustomers.length === 0 && (
                    <div className="py-4 text-center text-xs text-slate-400">Trống</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">Tên</th>
                  <th className="px-3 py-3">SĐT</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3">Giai đoạn</th>
                  <th className="px-3 py-3">Nguồn</th>
                  <th className="px-3 py-3 text-right">Tổng chi</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50 cursor-pointer" onClick={() => setSelected(c)}>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-3 py-3 text-slate-600">{c.phone || '—'}</td>
                    <td className="px-3 py-3 text-slate-600">{c.email || '—'}</td>
                    <td className="px-3 py-3">
                      <select value={c.stage} onClick={(e) => e.stopPropagation()} onChange={(e) => updateStage(c.id, e.target.value)}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs focus:outline-none">
                        {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">{c.source || '—'}</td>
                    <td className="px-3 py-3 text-right text-slate-700">{Number(c.totalSpent).toLocaleString('vi-VN')} ₫</td>
                    <td className="px-3 py-3">
                      <button onClick={(e) => { e.stopPropagation(); setSelected(c); setShowPurchase(true); }}
                        className="text-xs text-blue-600 hover:text-blue-800">+ Đơn hàng</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customer detail sidebar */}
      {selected && !showPurchase && (
        <div className="fixed inset-y-0 right-0 z-50 w-96 border-l border-slate-200 bg-white shadow-2xl overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h3 className="font-semibold text-slate-900">{selected.name}</h3>
            <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700">✕</button>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-slate-500">SĐT</span><div className="text-slate-900">{selected.phone || '—'}</div></div>
              <div><span className="text-xs text-slate-500">Email</span><div className="text-slate-900">{selected.email || '—'}</div></div>
              <div><span className="text-xs text-slate-500">Tuổi</span><div className="text-slate-900">{selected.age || '—'}</div></div>
              <div><span className="text-xs text-slate-500">Giới tính</span><div className="text-slate-900">{selected.gender || '—'}</div></div>
              <div><span className="text-xs text-slate-500">Địa chỉ</span><div className="text-slate-900">{selected.address || '—'}</div></div>
              <div><span className="text-xs text-slate-500">TP</span><div className="text-slate-900">{selected.city || '—'}</div></div>
            </div>

            <div className="flex gap-2">
              <select value={selected.stage} onChange={(e) => { updateStage(selected.id, e.target.value); setSelected({ ...selected, stage: e.target.value }); }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none">
                {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <button onClick={() => setShowPurchase(true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700">+ Đơn</button>
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-500 mb-2">Tổng chi: {Number(selected.totalSpent).toLocaleString('vi-VN')} ₫ | {selected.orderCount} đơn</div>
              {selected.purchases.map((p) => (
                <div key={p.id} className="flex justify-between text-xs border-b border-slate-200 py-1.5">
                  <span className="text-slate-700">{p.productName}</span>
                  <span className="text-emerald-600">{Number(p.amount).toLocaleString('vi-VN')} ₫</span>
                </div>
              ))}
              {selected.purchases.length === 0 && <div className="text-xs text-slate-400">Chưa có đơn hàng</div>}
            </div>

            {selected.notes && <div className="text-xs text-slate-500 italic">{selected.notes}</div>}
          </div>
        </div>
      )}

      {/* Purchase modal */}
      {showPurchase && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowPurchase(false)}>
          <div className="w-[400px] rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 font-semibold text-slate-900">Thêm đơn hàng - {selected.name}</h3>
            <div className="space-y-3">
              <input type="text" value={purchaseForm.product_name} onChange={(e) => setPurchaseForm({ ...purchaseForm, product_name: e.target.value })}
                placeholder="Tên sản phẩm" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none" />
              <div className="flex gap-2">
                <input type="number" value={purchaseForm.amount} onChange={(e) => setPurchaseForm({ ...purchaseForm, amount: e.target.value })}
                  placeholder="Số tiền (VND)" className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none" />
                <input type="number" value={purchaseForm.quantity} onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })}
                  placeholder="SL" className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none" />
              </div>
              <textarea value={purchaseForm.notes} onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
                placeholder="Ghi chú" rows={2} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setShowPurchase(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Hủy</button>
              <button onClick={addPurchase} disabled={!purchaseForm.product_name || !purchaseForm.amount}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">Lưu</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
