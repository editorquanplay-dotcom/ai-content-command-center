import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { searchMemory, saveMemory } from "@/lib/memory";
import { generateJsonWithConfiguredAi } from "@/lib/ai-provider-runtime";
import { APP_GUIDE } from "@/lib/app-guide";

const Schema = z.object({
  workspaceId: z.string().nullable().optional(),
  conversationId: z.string().nullable().optional(),
  message: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Tin nhắn không hợp lệ" }, { status: 400 });

  // Session is optional — chat works for both logged-in and anonymous users
  let session: any = null;
  let workspaceId: string | null = null;
  try {
    session = await getServerSession(authOptions);
    if (session?.user?.id) {
      workspaceId = parsed.data.workspaceId || await getOrCreateDefaultWorkspace(session.user.id);
    }
  } catch {}

  let memoryLines = "Chưa có.";
  if (workspaceId) {
    try {
      const memories = await searchMemory(workspaceId, parsed.data.message, 5);
      const memoryContext = memories.map((m: any) => m.content).filter(Boolean);
      if (memoryContext.length) {
        memoryLines = memoryContext.map((m: string, i: number) => `${i + 1}. ${m}`).join("\n");
      }
    } catch {}
  }

  const systemPrompt = `Bạn là trợ lý AI thân thiện của phần mềm AI Content Command Center. Nhiệm vụ của bạn là hướng dẫn người dùng sử dụng phần mềm một cách dễ hiểu, gần gũi.

Quy tắc trả lời:
- Dùng giọng văn thân thiện, tự nhiên như đang trò chuyện, không cứng nhắc hay dẫn nguyên văn bản hướng dẫn
- Trả lời ngắn gọn, đúng trọng tâm câu hỏi
- Nếu người dùng hỏi về tính năng, hướng dẫn từng bước cụ thể
- Có thể dùng emoji nhẹ nhàng cho sinh động
- Nếu không liên quan đến phần mềm, vẫn trả lời thân thiện nhưng nhắc nhẹ về các tính năng

Tài liệu hướng dẫn phần mềm:
${APP_GUIDE}

Memory từ các cuộc trò chuyện trước:
${memoryLines}`;

  const userMessage = parsed.data.message;
  const fallbackCaption = "Mình là trợ lý AI Content. Bạn có thể hỏi mình về cách tạo bài viết, lên lịch đăng, quản lý kênh, hay bất cứ tính năng nào của phần mềm nhé!";

  let reply: string;
  try {
    const result = await generateJsonWithConfiguredAi<any>({
      system: systemPrompt,
      prompt: `Người dùng hỏi: "${userMessage}"\n\nTrả về JSON: { "reply": "câu trả lời của bạn" }`,
      maxTokens: 1000,
      temperature: 0.7,
      fallback: { reply: fallbackCaption },
    });
    reply = String(result.json?.reply || result.json?.caption || fallbackCaption);
  } catch {
    reply = fallbackCaption;
  }

  // Save conversation and memory only for authenticated users
  let conversationId: string | undefined;
  if (session?.user?.id && workspaceId) {
    try {
      const conversation = parsed.data.conversationId
        ? await prisma.aIConversation.findUnique({ where: { id: parsed.data.conversationId } })
        : await prisma.aIConversation.create({ data: { workspaceId, title: parsed.data.message.slice(0, 80) } });

      if (conversation) {
        conversationId = conversation.id;
        await prisma.aIMessage.createMany({
          data: [
            { conversationId: conversation.id, userId: session.user.id, role: "user", content: parsed.data.message },
            { conversationId: conversation.id, role: "assistant", content: reply },
          ],
        });
      }

      await saveMemory(workspaceId, { type: "chat", title: parsed.data.message.slice(0, 80), content: `User: ${parsed.data.message}\nAI: ${reply}` });
    } catch {}
  }

  return NextResponse.json({ reply, conversationId });
}

async function getOrCreateDefaultWorkspace(userId: string) {
  const membership = await prisma.workspaceMember.findFirst({ where: { userId }, include: { workspace: true } });
  if (membership) return membership.workspaceId;

  const workspace = await prisma.workspace.create({
    data: {
      name: "Workspace mặc định",
      slug: `ws-${userId.slice(0, 8)}-${Date.now()}`,
      members: { create: { userId, role: "OWNER" } },
    },
  });
  return workspace.id;
}
