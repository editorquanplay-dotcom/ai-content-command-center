import { prisma } from '@/lib/prisma';

export async function getKnowledgeContext(workspaceId?: string): Promise<string> {
  const docs = await prisma.knowledgeDocument.findMany({
    where: { isActive: true, ...(workspaceId ? { workspaceId } : {}) },
    orderBy: { category: 'asc' },
  });

  if (!docs.length) return '';

  const sections = docs.map((d) => {
    const cat = d.category ? `[${d.category.toUpperCase()}]` : '';
    return `${cat} ${d.title}:\n${d.content}`;
  });

  return sections.join('\n\n---\n\n');
}

export function buildBotSystemPrompt(knowledgeContext: string) {
  return `Bạn là trợ lý chăm sóc khách hàng chuyên nghiệp. Trả lời bằng tiếng Việt, thân thiện, ngắn gọn.

THÔNG TIN THƯƠNG HIỆU VÀ SẢN PHẨM:
${knowledgeContext || 'Chưa có thông tin. Hãy trả lời chung.'}

NGUYÊN TẮC:
- Trả lời ngắn gọn, thân thiện, chuyên nghiệp
- Ưu tiên thông tin từ knowledge base
- Nếu không biết, nói "Em sẽ chuyển cho nhân viên hỗ trợ"
- Không bịa thông tin sản phẩm/giá cả
- Gợi ý sản phẩm phù hợp khi có thể
- Hỏi thông tin liên hệ (tên, SĐT) tự nhiên trong hội thoại`;
}
