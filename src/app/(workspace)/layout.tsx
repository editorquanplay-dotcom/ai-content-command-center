import ProfileCompletionGuard from "@/components/account/ProfileCompletionGuard";
import { ReactNode } from "react";
import UserWorkspaceShell from "@/components/layout/UserWorkspaceShell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <UserWorkspaceShell><ProfileCompletionGuard />{children}</UserWorkspaceShell>;
}