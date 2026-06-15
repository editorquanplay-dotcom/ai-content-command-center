import Link from "next/link";
import { FloatingAIChat } from "@/components/floating-ai-chat";

const nav = [
  ["/dashboard", "Tổng quan"],
  ["/content-studio", "Tạo content AI"],
  ["/master-content", "Master Content"],
  ["/workflow", "Workflow"],
  ["/content-library", "Kho nội dung"],
  ["/calendar", "Lịch đăng"],
  ["/channels", "Kênh đăng"],
  ["/account", "Tài khoản"],
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-[260px_1fr]">
      <aside className="bg-slate-950 text-white p-5 space-y-6">
        <div>
          <div className="font-bold text-lg">AI Content</div>
          <div className="text-xs text-slate-400">User Workspace</div>
        </div>
        <nav className="space-y-1">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className="block px-3 py-2 rounded-lg hover:bg-slate-800 text-sm">
              {label}
            </Link>
          ))}
        </nav>
        <div className="rounded-xl bg-slate-900 p-3 text-xs text-slate-300 leading-relaxed">
          CRM/Admin đã được tách khỏi giao diện người dùng. Admin dùng hệ quản trị riêng.
        </div>
      </aside>
      <section className="p-6 relative">
        {children}
        <FloatingAIChat />
      </section>
    </div>
  );
}
