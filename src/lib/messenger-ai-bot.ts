import { prisma } from '@/lib/prisma';
import { getKnowledgeContext, buildBotSystemPrompt } from '@/lib/knowledge-base';
import { generateJsonWithConfiguredAi } from '@/lib/ai-provider-runtime';
import { sendMessage } from '@/lib/facebook-messenger';

type BotReply = {
  reply: string;
  extractedInfo: {
    name?: string;
    phone?: string;
    email?: string;
    interest?: string;
    intent?: string; // buy, ask, support, complaint
  };
  shouldEscalate: boolean;
  suggestedStage?: string;
};

export async function generateAiReply(
  conversationId: string,
  incomingMessage: string,
  participantName?: string,
): Promise<BotReply> {
  const conversation = await prisma.messengerConversation.findUnique({
    where: { id: conversationId },
    include: { messages: { take: 10, orderBy: { createdAt: 'desc' } } },
  });

  if (!conversation) return { reply: '', extractedInfo: {}, shouldEscalate: true };

  const knowledgeContext = await getKnowledgeContext();
  const systemPrompt = buildBotSystemPrompt(knowledgeContext);

  const chatHistory = conversation.messages
    .reverse()
    .map((m) => `${m.isFromPage ? 'Bot' : 'Khách'}: ${m.content}`)
    .join('\n');

  const prompt = `Lịch sử chat:\n${chatHistory}\n\nKhách (${participantName || 'Unknown'}): ${incomingMessage}\n\nTrả về JSON:
{
  "reply": "Câu trả lời cho khách",
  "extractedInfo": {
    "name": "tên khách nếu phát hiện",
    "phone": "SĐT nếu phát hiện",
    "email": "email nếu phát hiện",
    "interest": "sản phẩm/dịch vụ quan tâm",
    "intent": "buy | ask | support | complaint"
  },
  "shouldEscalate": false,
  "suggestedStage": "POTENTIAL | INTERESTED | BUYING"
}`;

  const result = await generateJsonWithConfiguredAi<BotReply>({
    system: systemPrompt,
    prompt,
    fallback: { reply: 'Cảm ơn bạn đã nhắn tin. Nhân viên sẽ hỗ trợ bạn sớm nhất!', extractedInfo: {}, shouldEscalate: true },
  });

  return result.json;
}

export async function handleIncomingMessage(opts: {
  pageId: string;
  pageName?: string;
  senderId: string;
  senderName?: string;
  message: string;
  pageToken: string;
}) {
  const { pageId, pageName, senderId, senderName, message, pageToken } = opts;

  let conversation = await prisma.messengerConversation.findFirst({
    where: { pageId, participantId: senderId },
  });

  if (!conversation) {
    conversation = await prisma.messengerConversation.create({
      data: {
        pageId,
        pageName: pageName || pageId,
        participantId: senderId,
        participantName: senderName || 'Unknown',
        lastMessage: message,
        lastMessageAt: new Date(),
        unreadCount: 1,
      },
    });
  } else {
    await prisma.messengerConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessage: message,
        lastMessageAt: new Date(),
        unreadCount: { increment: 1 },
        pageName: pageName || conversation.pageName,
      },
    });
  }

  // Save incoming message
  await prisma.messengerMessage.create({
    data: {
      conversationId: conversation.id,
      senderId,
      senderName: senderName || undefined,
      content: message,
      isFromPage: false,
    },
  });

  // AI bot reply if enabled
  if (conversation.aiBotEnabled) {
    const botResult = await generateAiReply(conversation.id, message, senderName);

    if (botResult.reply && !botResult.shouldEscalate) {
      // Send via Facebook
      await sendMessage(pageId, senderId, botResult.reply, pageToken);

      // Save bot reply
      await prisma.messengerMessage.create({
        data: {
          conversationId: conversation.id,
          senderId: pageId,
          senderName: pageName || 'Bot',
          content: botResult.reply,
          isFromPage: true,
        },
      });
    }

    // Auto-create/update customer from extracted info
    if (botResult.extractedInfo.name || botResult.extractedInfo.phone || botResult.extractedInfo.email) {
      await upsertCustomerFromChat(conversation, botResult);
    }
  }
}

async function upsertCustomerFromChat(conversation: any, botResult: BotReply) {
  const info = botResult.extractedInfo;
  const existing = await prisma.customer.findFirst({
    where: {
      OR: [
        { messengerPsid: conversation.participantId },
        ...(info.phone ? [{ phone: info.phone }] : []),
        ...(info.email ? [{ email: info.email }] : []),
      ],
    },
  });

  const stage = (botResult.suggestedStage || 'POTENTIAL') as any;

  if (existing) {
    await prisma.customer.update({
      where: { id: existing.id },
      data: {
        ...(info.name && !existing.name ? { name: info.name } : {}),
        ...(info.phone && !existing.phone ? { phone: info.phone } : {}),
        ...(info.email && !existing.email ? { email: info.email } : {}),
        messengerPsid: conversation.participantId,
        lastContactAt: new Date(),
        sheetSynced: false,
      },
    });

    if (!conversation.customerId) {
      await prisma.messengerConversation.update({
        where: { id: conversation.id },
        data: { customerId: existing.id },
      });
    }
  } else {
    const customer = await prisma.customer.create({
      data: {
        name: info.name || conversation.participantName || 'Unknown',
        phone: info.phone,
        email: info.email,
        messengerPsid: conversation.participantId,
        facebookId: conversation.participantId,
        source: 'messenger',
        stage,
        lastContactAt: new Date(),
      },
    });

    await prisma.messengerConversation.update({
      where: { id: conversation.id },
      data: { customerId: customer.id },
    });
  }
}
