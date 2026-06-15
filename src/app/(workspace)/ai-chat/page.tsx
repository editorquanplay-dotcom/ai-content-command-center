"use client";

import { AppShell } from "@/components/app-shell";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatResponse = {
  reply?: string;
  conversationId?: string;
  error?: string;
};

const QUICK_PROMPTS = [
  "Gợi ý kế hoạch content Facebook cho 7 ngày tới.",
  "Viết lại nội dung này phù hợp Facebook, TikTok và YouTube.",
  "Phân tích lịch đăng và đề xuất nội dung nên ưu tiên.",
  "Tạo prompt thiết kế ảnh cho bài content này.",
];

function getFriendlyError(error: unknown) {
  const text = String(error || "").trim();

  if (!text) return "Có lỗi xảy ra. Vui lòng thử lại.";
  if (text.includes("Failed to fetch")) return "Không kết nối được máy chủ. Vui lòng kiểm tra lại kết nối hoặc API.";
  if (text.includes("Unexpected token")) return "API trả về dữ liệu không hợp lệ. Vui lòng kiểm tra route /api/ai/chat.";
  if (text.includes("Unauthorized") || text.includes("401")) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  if (text.includes("Tin nhắn không hợp lệ")) return "Vui lòng nhập nội dung trước khi gửi AI.";

  return text;
}

export default function AIChatPage() {
  const [message, setMessage] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  function resetChat() {
    setMessage("");
    setReply("");
    setError("");
    setMessages([]);
    setConversationId(null);
    textareaRef.current?.focus();
  }

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    const cleanMessage = message.trim();
    if (!cleanMessage) {
      setError("Vui lòng nhập nội dung cần hỏi AI.");
      textareaRef.current?.focus();
      return;
    }

    setLoading(true);
    setError("");
    setReply("");

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: cleanMessage }];
    setMessages(nextMessages);
    setMessage("");

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleanMessage,
          conversationId,
        }),
      });

      const data: ChatResponse = await res.json().catch(() => ({}));

      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const aiReply = data.reply || "AI chưa trả về nội dung.";
      setConversationId(data.conversationId || conversationId);
      setReply(aiReply);
      setMessages([...nextMessages, { role: "assistant", content: aiReply }]);
    } catch (err) {
      const friendly = getFriendlyError(err instanceof Error ? err.message : err);
      setError(friendly);
      setMessages(nextMessages);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      send();
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Chat AI Agent</h1>
            <p className="mt-1 text-sm text-slate-500">
              Hỏi AI về kế hoạch content, bài cũ, lịch đăng, lỗi đăng bài hoặc yêu cầu viết nội dung theo từng nền tảng.
            </p>
          </div>

          <button
            type="button"
            onClick={resetChat}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tạo cuộc trò chuyện mới
          </button>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 grid gap-2 md:grid-cols-2">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setMessage(item);
                  textareaRef.current?.focus();
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              >
                {item}
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={send}>
            <textarea
              ref={textareaRef}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setError("");
              }}
              onKeyDown={handleKeyDown}
              className="min-h-36 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-slate-900"
              placeholder="Nhập yêu cầu cho AI. Có thể dùng Ctrl + Enter để gửi nhanh..."
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {conversationId ? `Conversation: ${conversationId}` : "Cuộc trò chuyện mới"}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Đang xử lý..." : "Gửi AI"}
              </button>
            </div>
          </form>

          {error ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-950">Nội dung trao đổi</h2>
            <span className="text-xs font-medium text-slate-500">{messages.length} tin nhắn</span>
          </div>

          {messages.length === 0 ? (
            <div className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
              Chưa có nội dung. Hãy nhập yêu cầu ở trên để bắt đầu.
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((item, index) => (
                <div
                  key={`${item.role}-${index}`}
                  className={`rounded-2xl px-4 py-3 ${
                    item.role === "user"
                      ? "ml-auto max-w-[85%] bg-slate-950 text-white"
                      : "mr-auto max-w-[92%] bg-slate-50 text-slate-900"
                  }`}
                >
                  <div className="mb-1 text-xs font-bold uppercase opacity-70">
                    {item.role === "user" ? "Bạn" : "AI Agent"}
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-6">{item.content}</div>
                </div>
              ))}

              {loading ? (
                <div className="mr-auto max-w-[92%] rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  AI đang suy nghĩ...
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>
          )}
        </section>

        {reply ? (
          <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
            <h2 className="text-sm font-bold uppercase text-blue-700">Phản hồi mới nhất</h2>
            <div className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-4 text-sm leading-6 text-slate-900">
              {reply}
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
