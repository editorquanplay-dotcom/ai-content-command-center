"use client";

import { useState, useRef, useEffect } from "react";
import FloatingAiButton from "@/components/layout/FloatingAiButton";

type Message = { role: "user" | "assistant"; content: string };

export default function FloatingAiChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, conversationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi kết nối AI");
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply || "Không có phản hồi." }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", content: err instanceof Error ? `⚠️ ${err.message}` : "⚠️ Không thể kết nối AI." }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-white lg:inset-auto lg:bottom-24 lg:right-6 lg:w-[380px] lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-2xl" style={{ maxHeight: "100vh" }}>
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#020b2b] px-4 py-3 text-white">
            <div>
              <div className="text-sm font-bold">Chat AI Agent</div>
              <div className="text-xs text-slate-300">Hỏi AI về content, lịch đăng, kênh hoặc lỗi hệ thống</div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-sm hover:bg-white/10">×</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3" style={{ minHeight: 120 }}>
            {messages.length === 0 && !loading ? (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-400 py-8">
                Xin chào! Bạn cần hỗ trợ gì về phần mềm?
              </div>
            ) : null}
            {messages.map((msg, i) => (
              <div key={i} className={`mb-2 flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${msg.role === "user" ? "bg-[#020b2b] text-white" : "bg-slate-100 text-slate-800"}`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {loading ? (
              <div className="mb-2 flex justify-start">
                <div className="rounded-2xl bg-slate-100 px-3 py-2 text-sm text-slate-500">
                  <span className="inline-flex gap-1">
                    <span className="animate-bounce">●</span>
                    <span className="animate-bounce" style={{ animationDelay: "0.15s" }}>●</span>
                    <span className="animate-bounce" style={{ animationDelay: "0.3s" }}>●</span>
                  </span>
                </div>
              </div>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-slate-100 p-3">
            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                className="h-10 max-h-24 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-950"
                placeholder="Nhập câu hỏi..."
                rows={1}
              />
              <button
                type="button"
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                className="rounded-xl bg-[#020b2b] px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                Gửi
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <FloatingAiButton onClick={() => setOpen((v) => !v)} />
    </>
  );
}
