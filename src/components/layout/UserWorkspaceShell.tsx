"use client";

import { ReactNode, createContext, useContext, useState } from "react";
import WorkspaceSidebar from "@/components/layout/WorkspaceSidebar";
import FloatingAiChat from "@/components/layout/FloatingAiChat";

type Props = {
  children: ReactNode;
};

export const WorkspaceShellContext = createContext(false);

export function useIsInsideWorkspaceShell() {
  return useContext(WorkspaceShellContext);
}

export default function UserWorkspaceShell({ children }: Props) {
  const alreadyInsideWorkspaceShell = useIsInsideWorkspaceShell();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (alreadyInsideWorkspaceShell) {
    return <>{children}</>;
  }

  return (
    <WorkspaceShellContext.Provider value={true}>
      <div className="min-h-screen bg-slate-100 text-slate-950">
        <WorkspaceSidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Mobile top bar */}
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-[#020b2b] px-3 py-2.5 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-1.5 text-white hover:bg-white/10"
            aria-label="Mở menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
          </button>
          <span className="text-sm font-bold text-white">AI Content</span>
        </div>

        <div className="min-h-screen lg:pl-56">
          <div className="min-h-screen px-3 py-2">
            {children}
          </div>
        </div>

        <FloatingAiChat />
      </div>
    </WorkspaceShellContext.Provider>
  );
}
