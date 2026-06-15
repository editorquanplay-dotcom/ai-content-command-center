"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

type NavItem = {
  label: string;
  href: string;
  aliases?: string[];
};

const NAV_ITEMS: NavItem[] = [
  { label: "Tổng quan", href: "/dashboard" },
  { label: "Tạo content AI", href: "/content-studio" },
  { label: "Master Content", href: "/master-content" },
  { label: "Workflow", href: "/workflow", aliases: ["/workflow-builder"] },
  { label: "Kho nội dung", href: "/content-library", aliases: ["/content"] },
  { label: "Lịch đăng", href: "/calendar" },
  { label: "Kênh đăng", href: "/channels" },
  { label: "Quảng cáo", href: "/ads", aliases: ["/ads/campaigns"] },
  { label: "Messenger", href: "/messenger" },
  { label: "CRM", href: "/crm" },
  { label: "Phân tích Page", href: "/analytics" },
  { label: "Knowledge Base", href: "/knowledge" },
  { label: "Tài khoản", href: "/account" },
];

function isActivePath(pathname: string, item: NavItem) {
  const paths = [item.href, ...(item.aliases || [])];
  return paths.some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

export default function WorkspaceSidebar({ mobileOpen, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 w-56 border-r border-slate-800 bg-[#020b2b] text-white transition-transform duration-200",
          "lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-5">
            <div>
              <div className="text-2xl font-bold leading-none">AI Content</div>
              <div className="mt-1 text-xs text-slate-300">User Workspace</div>
            </div>
            {onClose && (
              <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = isActivePath(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={[
                        "block rounded-xl px-3 py-2.5 text-sm font-medium transition",
                        active
                          ? "bg-slate-900 text-white ring-1 ring-white/70"
                          : "text-slate-100 hover:bg-slate-900/70 hover:text-white",
                      ].join(" ")}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="p-3">
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-red-900/30 hover:border-red-500/40 hover:text-red-300"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Đăng xuất
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
