import { NextResponse } from "next/server";
import { requireSession } from "@/lib/http";
import { prisma } from "@/lib/prisma";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "workspace";
}

export async function GET() {
  const { session, response } = await requireSession();
  if (response) return response;

  const userId = session!.user.id;

  const member = await prisma.workspaceMember.findFirst({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });

  if (member?.workspace) {
    return NextResponse.json({ workspace: member.workspace });
  }

  const baseName = session!.user.name || "Workspace của tôi";
  const workspace = await prisma.workspace.create({
    data: {
      name: baseName,
      slug: `${slugify(baseName)}-${Date.now()}`,
      members: {
        create: {
          userId,
          role: "OWNER",
        },
      },
    },
  });

  await prisma.brandProfile.create({
    data: {
      workspaceId: workspace.id,
      name: baseName,
      industry: "Content marketing",
      audience: "Khách hàng mục tiêu",
      voice: "Rõ ràng, dễ hiểu, thực tế",
      rules: {},
    },
  });

  return NextResponse.json({ workspace });
}
