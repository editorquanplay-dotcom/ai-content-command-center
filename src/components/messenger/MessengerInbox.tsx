"use client";

import { useEffect, useState } from 'react';

type Conversation = {
  id: string;
  pageId: string;
  pageName: string | null;
  participantId: string;
  participantName: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  tags: string[];
  aiBotEnabled: boolean;
  customer?: { id: string; name: string; stage: string; phone: string } | null;
};

type Message = {
  id: string;
  senderId: string;
  senderName: string | null;
  content: string;
  isFromPage: boolean;
  createdAt: string;
};

export default function MessengerInbox() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [sendError, setSendError] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  async function loadConversations() {
    setLoading(true);
    try {
      const res = await fetch('/api/messenger/conversations');
      const data = await res.json();
      if (data.ok) setConversations(data.conversations || []);
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(id: string) {
    setSelected(id);
    const res = await fetch(`/api/messenger/messages?conversation_id=${id}`);
    const data = await res.json();
    if (data.ok) setMessages(data.messages || []);
  }

  async function sendReply() {
    if (!reply.trim() || !selected) return;
    setSending(true);
    try {
      const res = await fetch('/api/messenger/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: selected, message: reply }),
      });
      const data = await res.json();
      if (data.ok) {
        setReply('');
        loadMessages(selected);
        loadConversations();
      } else {
        setSendError(data.error || 'Gửi tin nhắn thất bại');
        setTimeout(() => setSendError(''), 5000);
      }
    } catch {
      setSendError('Lỗi kết nối. Vui lòng thử lại.');
      setTimeout(() => setSendError(''), 5000);
    } finally {
      setSending(false);
    }
  }

  async function getAiSuggestion() {
    if (!selected) return;
    const conv = conversations.find((c) => c.id === selected);
    const res = await fetch('/api/messenger/ai-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: selected,
        message: conv?.lastMessage || '',
        participant_name: conv?.participantName,
      }),
    });
    const data = await res.json();
    if (data.ok && data.reply) setReply(data.reply);
  }

  async function syncAll() {
    setSyncing(true);
    setSyncStatus('Đang đồng bộ...');
    try {
      const res = await fetch('/api/messenger/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync_all: true }),
      });
      const data = await res.json();
      if (data.ok) {
        const total = data.results?.reduce((s: number, r: { synced: number }) => s + r.synced, 0) || 0;
        setSyncStatus(`Đã sync ${total} cuộc hội thoại từ ${data.pages || 0} page`);
        loadConversations();
      } else {
        setSyncStatus(`Lỗi: ${data.error}`);
      }
    } catch {
      setSyncStatus('Lỗi kết nối');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncStatus(''), 5000);
    }
  }

  useEffect(() => { loadConversations(); }, []);

  useEffect(() => {
    const timer = setInterval(loadConversations, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selected) return;
    const timer = setInterval(() => loadMessages(selected), 5000);
    return () => clearInterval(timer);
  }, [selected]);

  const filtered = filter === 'unread' ? conversations.filter((c) => c.unreadCount > 0) : conversations;
  const selectedConv = conversations.find((c) => c.id === selected);

  const pages = [...new Set(filtered.map((c) => c.pageName || c.pageId))];

  function timeAgo(d: string | null) {
    if (!d) return '';
    const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
    if (mins < 60) return `${mins}p`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
  }

  return (
    <div className="flex h-[calc(100vh-2rem)]">
      {/* Sidebar */}
      <div className="w-80 flex-shrink-0 border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Messenger Hub</h2>
            <div className="flex gap-1">
              <button onClick={() => setFilter('all')}
                className={`rounded-lg px-2 py-1 text-xs ${filter === 'all' ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                Tất cả
              </button>
              <button onClick={() => setFilter('unread')}
                className={`rounded-lg px-2 py-1 text-xs ${filter === 'unread' ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                Chưa đọc
              </button>
            </div>
          </div>
          {syncStatus && <div className="mt-1 text-xs text-emerald-600">{syncStatus}</div>}
          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Tự động cập nhật mỗi 10s
          </div>
        </div>

        <div className="overflow-y-auto" style={{ height: 'calc(100% - 56px)' }}>
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">Đang tải...</div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
              Chưa có cuộc hội thoại nào
            </div>
          ) : (
            pages.map((pageName) => (
              <div key={pageName}>
                <div className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-600 bg-slate-50">
                  {pageName}
                </div>
                {filtered.filter((c) => (c.pageName || c.pageId) === pageName).map((c) => (
                  <button key={c.id} onClick={() => loadMessages(c.id)}
                    className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${selected === c.id ? 'bg-blue-50' : ''}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-slate-900 truncate max-w-[160px]">{c.participantName || 'Unknown'}</span>
                      <span className="text-xs text-slate-400">{timeAgo(c.lastMessageAt)}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">{c.lastMessage || '...'}</div>
                    <div className="mt-1 flex items-center gap-1.5">
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{c.unreadCount}</span>
                      )}
                      {c.aiBotEnabled && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] text-purple-600">AI</span>
                      )}
                      {c.customer && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-600">{c.customer.stage}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex flex-1 flex-col bg-slate-50">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-slate-400">
            <div className="text-4xl mb-3">💬</div>
            <div className="text-slate-500">Chọn cuộc hội thoại để xem tin nhắn</div>
            <div className="mt-2 text-xs text-slate-400">Tất cả các page được gom về 1 inbox</div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
              <div className="h-9 w-9 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white">
                {(selectedConv?.participantName || '?')[0].toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="font-medium text-sm text-slate-900">{selectedConv?.participantName || 'Unknown'}</div>
                <div className="text-xs text-slate-500">
                  {selectedConv?.pageName && <span className="text-blue-600">{selectedConv.pageName}</span>}
                  {selectedConv?.customer && (
                    <span className="ml-2 text-emerald-600">CRM: {selectedConv.customer.stage} | {selectedConv.customer.phone || 'No phone'}</span>
                  )}
                </div>
              </div>
              <button onClick={getAiSuggestion}
                className="rounded-lg border border-purple-300 bg-purple-50 px-3 py-1.5 text-xs text-purple-700 hover:bg-purple-100">
                AI Gợi ý
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.isFromPage ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
                    m.isFromPage ? 'bg-blue-600 text-white' : 'bg-white text-slate-900 border border-slate-200 shadow-sm'
                  }`}>
                    {m.isFromPage && m.senderName?.includes('Bot') && (
                      <div className="text-[10px] text-blue-200 mb-0.5">🤖 AI Bot</div>
                    )}
                    <div>{m.content}</div>
                    <div className={`mt-1 text-[10px] ${m.isFromPage ? 'text-blue-200' : 'text-slate-400'}`}>
                      {new Date(m.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="py-10 text-center text-sm text-slate-400">Không có tin nhắn</div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-white px-5 py-3">
              {sendError && (
                <div className="mb-2 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs text-red-600">{sendError}</div>
              )}
              <div className="flex gap-2">
                <input type="text" value={reply} onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                  placeholder="Nhập tin nhắn..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:border-blue-500 focus:outline-none" />
                <button onClick={sendReply} disabled={sending || !reply.trim()}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                  {sending ? '...' : 'Gửi'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
