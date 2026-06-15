"use client";

import { useEffect, useState, useRef } from 'react';

type Doc = {
  id: string;
  title: string;
  docType: string;
  content: string;
  sourceUrl: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: string;
};

const CATEGORIES = [
  { value: 'brand_info', label: 'Thông tin thương hiệu' },
  { value: 'sale_kit', label: 'Sale Kit' },
  { value: 'product', label: 'Sản phẩm / Dịch vụ' },
  { value: 'faq', label: 'FAQ' },
  { value: 'policy', label: 'Chính sách' },
  { value: 'general', label: 'Chung' },
];

export default function KnowledgeBase() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<'text' | 'file' | 'url'>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [category, setCategory] = useState('general');
  const [saving, setSaving] = useState(false);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [fetchMsg, setFetchMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/knowledge');
      const data = await res.json();
      if (data.ok) setDocs(data.documents || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function addText() {
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, doc_type: 'text', category, source_url: sourceUrl || undefined }),
      });
      if ((await res.json()).ok) {
        resetForm();
        load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadFile() {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title || file.name);
      formData.append('category', category);
      const res = await fetch('/api/knowledge/upload', { method: 'POST', body: formData });
      if ((await res.json()).ok) {
        resetForm();
        load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function fetchFromUrl() {
    if (!sourceUrl.trim()) return;
    setFetchingUrl(true);
    try {
      const res = await fetch(sourceUrl);
      const text = await res.text();
      const plainText = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      setContent(plainText.slice(0, 20000));
      if (!title) setTitle(sourceUrl.split('/').pop() || 'Imported URL');
    } catch {
      setFetchMsg('Không thể tải nội dung từ URL');
      setTimeout(() => setFetchMsg(''), 4000);
    } finally {
      setFetchingUrl(false);
    }
  }

  async function deleteDoc(id: string) {
    await fetch(`/api/knowledge?id=${id}`, { method: 'DELETE' });
    load();
  }

  function resetForm() {
    setShowAdd(false);
    setTitle('');
    setContent('');
    setSourceUrl('');
    setCategory('general');
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Knowledge Base</h1>
          <p className="mt-1 text-sm text-slate-500">Dữ liệu thương hiệu, sale kit cho AI Bot tự động trả lời</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          {showAdd ? 'Đóng' : '+ Thêm dữ liệu'}
        </button>
      </div>

      {fetchMsg && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">{fetchMsg}</div>
      )}

      {/* Add form */}
      {showAdd && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1 w-fit">
            {(['text', 'file', 'url'] as const).map((m) => (
              <button key={m} onClick={() => setAddMode(m)}
                className={`rounded-lg px-4 py-1.5 text-sm ${addMode === m ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                {m === 'text' ? 'Nhập text' : m === 'file' ? 'Upload file' : 'Link URL'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Tiêu đề</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Bảng giá sản phẩm 2026"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Danh mục</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:outline-none">
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>

          {addMode === 'url' && (
            <div className="mt-3 flex gap-2">
              <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://docs.google.com/..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:outline-none" />
              <button onClick={fetchFromUrl} disabled={fetchingUrl}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                {fetchingUrl ? 'Đang tải...' : 'Fetch'}
              </button>
            </div>
          )}

          {addMode === 'file' && (
            <div className="mt-3">
              <input type="file" ref={fileRef} accept=".txt,.md,.csv,.json,.html,.doc,.docx"
                className="text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-blue-700" />
              <p className="mt-1 text-xs text-slate-400">Hỗ trợ: txt, md, csv, json, html</p>
            </div>
          )}

          {(addMode === 'text' || addMode === 'url') && (
            <div className="mt-3">
              <label className="mb-1 block text-xs text-slate-500">Nội dung</label>
              <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={8}
                placeholder="Nhập thông tin thương hiệu, bảng giá, FAQ, chính sách... AI sẽ dùng dữ liệu này để trả lời khách hàng."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <button onClick={addMode === 'file' ? uploadFile : addText} disabled={saving}
              className="rounded-xl bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Đang lưu...' : 'Lưu vào Knowledge Base'}
            </button>
          </div>
        </div>
      )}

      {/* Document list */}
      {loading ? (
        <div className="py-20 text-center text-slate-400">Đang tải...</div>
      ) : docs.length === 0 ? (
        <div className="py-20 text-center">
          <div className="text-4xl mb-3">📚</div>
          <p className="text-slate-500">Chưa có dữ liệu nào trong Knowledge Base</p>
          <p className="mt-1 text-sm text-slate-400">Thêm thông tin thương hiệu, sale kit, FAQ để AI Bot có thể tự động trả lời khách hàng</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {docs.map((doc) => (
            <div key={doc.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">{doc.title}</h3>
                  <div className="mt-1 flex gap-2 text-xs">
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-blue-600">
                      {CATEGORIES.find((c) => c.value === doc.category)?.label || doc.category}
                    </span>
                    <span className="text-slate-400">{doc.docType}</span>
                    <span className="text-slate-400">{new Date(doc.createdAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                </div>
                <button onClick={() => deleteDoc(doc.id)} className="text-xs text-red-500 hover:text-red-700">Xóa</button>
              </div>
              <p className="mt-3 text-sm text-slate-600 line-clamp-4">{doc.content}</p>
              {doc.sourceUrl && <div className="mt-2 text-xs text-blue-600 truncate">{doc.sourceUrl}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
