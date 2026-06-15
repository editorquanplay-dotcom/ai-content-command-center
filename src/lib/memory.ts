import { prisma } from "@/lib/prisma";
import { createEmbedding } from "@/lib/ai";

export async function searchMemory(workspaceId: string, query: string, limit = 5) {
  const embedding = await createEmbedding(query);
  if (!embedding) {
    // Fallback khi chưa có OpenAI key: tìm theo keyword đơn giản.
    return prisma.memoryItem.findMany({
      where: { workspaceId, content: { contains: query, mode: "insensitive" } },
      take: limit,
      orderBy: { createdAt: "desc" },
    });
  }

  // pgvector raw query. Prisma chưa có API native ổn định cho vector nên dùng $queryRawUnsafe có kiểm soát.
  const vector = `[${embedding.join(",")}]`;
  return prisma.$queryRawUnsafe<Array<{ id: string; title: string | null; content: string; similarity: number }>>(
    `SELECT id, title, content, similarity FROM match_memory_items($1::vector, $2::text, $3::int)`,
    vector,
    workspaceId,
    limit,
  );
}

export async function saveMemory(workspaceId: string, input: { type: string; title?: string; content: string; metadata?: Record<string, unknown> }) {
  const embedding = await createEmbedding(input.content);
  const item = await prisma.memoryItem.create({
    data: {
      workspaceId,
      type: input.type,
      title: input.title,
      content: input.content,
      metadata: input.metadata,
    },
  });

  if (embedding) {
    const vector = `[${embedding.join(",")}]`;
    await prisma.$executeRawUnsafe(`UPDATE "MemoryItem" SET embedding = $1::vector WHERE id = $2`, vector, item.id);
  }

  return item;
}
