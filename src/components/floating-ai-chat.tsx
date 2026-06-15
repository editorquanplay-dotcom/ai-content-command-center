"use client";

import { useState } from "react";

export function FloatingAIChat() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!message.trim()) return;
    setLoading(true);
    setReply("");

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      const data = await res.json();
      setReply(data.reply || data.error || "Không có phản hồi");
    } catch (error) {
      setReply("Không thể kết nối AI Agent. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open ? (
        <div className="mb-4 w-[380px] max-w-[calc(100vw-48px)] rounded-2xl border bg-white shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between bg-slate-950 text-white px-4 py-3">
            <div>
              <div className="font-semibold">AI Agent</div>
              <div className="text-xs text-slate-300">Hỏi về content, lịch đăng, lỗi đăng bài</div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-full px-2 py-1 hover:bg-white/10">×</button>
          </div>

          <div className="p-4 space-y-3">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full min-h-28 rounded-xl border p-3 text-sm outline-none focus:ring-2 focus:ring-slate-900"
              placeholder="Ví dụ: Tạo 5 ý tưởng content dựa trên Master Content về đường huyết ổn định..."
            />
            <button
              onClick={send}
              disabled={loading}
              className="w-full rounded-xl bg-slate-950 px-4 py-2 text-white disabled:opacity-60"
            >
              {loading ? "AI đang xử lý..." : "Gửi AI"}
            </button>

            {reply ? (
              <div className="max-h-64 overflow-auto rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap border">
                {reply}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <button
        onClick={() => setOpen((v) => !v)}
        className="h-16 w-16 rounded-full bg-slate-950 text-white shadow-2xl border-4 border-white font-bold text-xl hover:scale-105 transition"
        aria-label="Mở AI chat"
      >
        AI
      </button>
    </div>
  );
}
