"use client";

import UserWorkspaceShell from "@/components/layout/UserWorkspaceShell";

export default function MasterContentPage() {
  return (
    <UserWorkspaceShell>
      <main className="px-3 py-4">
        {/* Giữ nguyên nội dung module hiện tại của bạn ở đây */}
        <h1 className="text-3xl font-bold">Master Content</h1>
      </main>
    </UserWorkspaceShell>
  );
}
