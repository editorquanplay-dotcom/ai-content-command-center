import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getConversations, getMessages, subscribePageToMessaging } from '@/lib/facebook-messenger';
import { getChannelSettingsFromSheet } from '@/lib/channel-settings';
import { getCampaigns } from '@/lib/facebook-ads';
import { getPageInfo, getPageInsights, getPagePosts, parseInsightsResponse, parsePostsResponse } from '@/lib/facebook-page-analytics';

const CRON_SECRET = process.env.CRON_SECRET || 'auto-sync-secret';

async function autoCreateCrmLead(participantId: string, participantName: string, pageName: string, conversationId: string) {
  try {
    const existingLink = await prisma.messengerConversation.findUnique({
      where: { id: conversationId },
      select: { leadId: true },
    });
    if (existingLink?.leadId) return null;

    const existingLead = await prisma.cRMLead.findFirst({
      where: {
        OR: [
          { name: participantName },
          { notes: { contains: participantId } },
        ],
      },
    });

    if (existingLead) {
      await prisma.messengerConversation.update({
        where: { id: conversationId },
        data: { leadId: existingLead.id },
      });
      return existingLead.id;
    }

    const lead = await prisma.cRMLead.create({
      data: {
        name: participantName || 'Unknown',
        stage: 'POTENTIAL',
        source: 'messenger',
        notes: `Facebook ID: ${participantId} | Page: ${pageName}`,
      },
    });

    await prisma.messengerConversation.update({
      where: { id: conversationId },
      data: { leadId: lead.id },
    });

    return lead.id;
  } catch {
    return null;
  }
}

function extractContactInfo(messages: { content: string; isFromPage: boolean }[]) {
  const info: { phone?: string; email?: string } = {};
  for (const msg of messages) {
    if (msg.isFromPage) continue;
    const phoneMatch = msg.content.match(/(?:0|\+84)\d{9,10}/);
    if (phoneMatch) info.phone = phoneMatch[0];
    const emailMatch = msg.content.match(/[\w.-]+@[\w.-]+\.\w+/);
    if (emailMatch) info.email = emailMatch[0];
  }
  return info;
}

async function syncMessengerPage(pageId: string, pageToken: string, pageName: string) {
  const convResult = await getConversations(pageId, pageToken, 20);
  if (!convResult.ok) return { page: pageName, synced: 0, newMessages: 0, newLeads: 0, error: convResult.error };

  const conversations = convResult.data?.data || [];
  let synced = 0;
  let newMessages = 0;
  let newLeads = 0;

  for (const conv of conversations) {
    const participant = conv.participants?.data?.find((p: { id: string }) => p.id !== pageId);
    if (!participant) continue;

    const msgResult = await getMessages(conv.id, pageToken, 25);
    const latestMsg = msgResult.data?.data?.[0];

    const existing = await prisma.messengerConversation.findFirst({
      where: { pageId, participantId: participant.id },
    });

    if (existing) {
      await prisma.messengerConversation.update({
        where: { id: existing.id },
        data: {
          participantName: participant.name || existing.participantName,
          pageName: pageName || existing.pageName,
          lastMessage: latestMsg?.message || existing.lastMessage,
          lastMessageAt: latestMsg ? new Date(latestMsg.created_time) : existing.lastMessageAt,
          unreadCount: conv.message_count || 0,
        },
      });

      if (msgResult.ok && msgResult.data?.data) {
        const existingMsgs = await prisma.messengerMessage.findMany({
          where: { conversationId: existing.id },
          select: { createdAt: true, senderId: true, content: true },
          orderBy: { createdAt: 'desc' },
          take: 50,
        });
        const existingKeys = new Set(
          existingMsgs.map((m) => `${m.senderId}_${Math.floor(m.createdAt.getTime() / 1000)}`)
        );

        const newMsgs: { content: string; isFromPage: boolean }[] = [];
        for (const msg of msgResult.data.data.reverse()) {
          const key = `${msg.from.id}_${Math.floor(new Date(msg.created_time).getTime() / 1000)}`;
          if (existingKeys.has(key)) continue;
          if (!msg.message) continue;
          await prisma.messengerMessage.create({
            data: {
              conversationId: existing.id,
              senderId: msg.from.id,
              senderName: msg.from.name,
              content: msg.message,
              isFromPage: msg.from.id === pageId,
              createdAt: new Date(msg.created_time),
            },
          });
          newMsgs.push({ content: msg.message, isFromPage: msg.from.id === pageId });
          newMessages++;
        }

        if (!existing.leadId) {
          const leadId = await autoCreateCrmLead(participant.id, participant.name, pageName, existing.id);
          if (leadId) newLeads++;
        }

        if (newMsgs.length > 0 && existing.leadId) {
          const contact = extractContactInfo(newMsgs);
          if (contact.phone || contact.email) {
            await prisma.cRMLead.update({
              where: { id: existing.leadId },
              data: {
                ...(contact.phone ? { phone: contact.phone } : {}),
                ...(contact.email ? { email: contact.email } : {}),
              },
            });
          }
        }
      }
    } else {
      const created = await prisma.messengerConversation.create({
        data: {
          pageId,
          pageName,
          participantId: participant.id,
          participantName: participant.name || 'Unknown',
          lastMessage: latestMsg?.message,
          lastMessageAt: latestMsg ? new Date(latestMsg.created_time) : new Date(),
          unreadCount: conv.message_count || 0,
        },
      });

      if (msgResult.ok && msgResult.data?.data) {
        const allMsgs: { content: string; isFromPage: boolean }[] = [];
        for (const msg of msgResult.data.data.reverse()) {
          if (!msg.message) continue;
          await prisma.messengerMessage.create({
            data: {
              conversationId: created.id,
              senderId: msg.from.id,
              senderName: msg.from.name,
              content: msg.message,
              isFromPage: msg.from.id === pageId,
              createdAt: new Date(msg.created_time),
            },
          });
          allMsgs.push({ content: msg.message, isFromPage: msg.from.id === pageId });
          newMessages++;
        }

        const leadId = await autoCreateCrmLead(participant.id, participant.name, pageName, created.id);
        if (leadId) {
          newLeads++;
          const contact = extractContactInfo(allMsgs);
          if (contact.phone || contact.email) {
            await prisma.cRMLead.update({
              where: { id: leadId },
              data: {
                ...(contact.phone ? { phone: contact.phone } : {}),
                ...(contact.email ? { email: contact.email } : {}),
              },
            });
          }
        }
      }
    }
    synced++;
  }

  return { page: pageName, synced, newMessages, newLeads };
}

async function syncAdsCampaigns() {
  const accounts = await prisma.adAccount.findMany({ where: { status: 'active' } });
  const results: { account: string; synced: number; error?: string }[] = [];

  for (const acc of accounts) {
    try {
      const campResult = await getCampaigns(acc.accountId, acc.accessToken);
      if (!campResult.ok) {
        results.push({ account: acc.name, synced: 0, error: campResult.error });
        continue;
      }

      const campaigns = campResult.data?.data || [];
      let synced = 0;

      for (const camp of campaigns) {
        const existing = await prisma.adCampaign.findFirst({
          where: { externalId: camp.id },
        });

        if (existing) {
          await prisma.adCampaign.update({
            where: { id: existing.id },
            data: {
              name: camp.name,
              status: camp.status,
              lastSyncAt: new Date(),
            },
          });
        } else {
          await prisma.adCampaign.create({
            data: {
              adAccountId: acc.id,
              externalId: camp.id,
              name: camp.name,
              objective: camp.objective || 'UNKNOWN',
              status: camp.status || 'UNKNOWN',
              dailyBudget: camp.daily_budget ? parseFloat(camp.daily_budget) / 100 : null,
              lifetimeBudget: camp.lifetime_budget ? parseFloat(camp.lifetime_budget) / 100 : null,
              lastSyncAt: new Date(),
            },
          });
        }
        synced++;
      }

      results.push({ account: acc.name, synced });
    } catch (e) {
      results.push({ account: acc.name, synced: 0, error: String(e) });
    }
  }

  return results;
}

async function syncPageAnalytics() {
  const settings = await getChannelSettingsFromSheet();
  const fbPages = settings.items.filter(
    (ch) => (ch.platform === 'facebook_page' || ch.platform === 'fanpage') && ch.hasToken && ch.hasId
  );

  const results: { page: string; snapshots: number; posts: number; error?: string }[] = [];

  for (const page of fbPages) {
    const token = String(page.raw?.token || page.raw?.access_token || '');
    if (!token || !page.pageId) continue;

    try {
      const [pageInfo, insightsResult, postsResult] = await Promise.all([
        getPageInfo(page.pageId, token),
        getPageInsights(page.pageId, token, 'day'),
        getPagePosts(page.pageId, token, 25),
      ]);

      let snapshots = 0;
      const errors: string[] = [];
      if (!insightsResult.ok) errors.push(`insights: ${insightsResult.error}`);
      if (!postsResult.ok) errors.push(`posts: ${postsResult.error}`);
      if (insightsResult.ok) {
        const parsed = parseInsightsResponse(insightsResult.data);
        const pageName = pageInfo.data?.name || page.name;
        for (const day of parsed) {
          if (!day.date) continue;
          await prisma.pageInsightSnapshot.upsert({
            where: { pageId_date: { pageId: page.pageId, date: new Date(day.date) } },
            update: {
              pageName,
              reach: day.reach,
              impressions: day.impressions,
              engagement: day.engagement,
              followersNew: day.followersNew,
              views: day.views,
              reactions: day.reactions,
            },
            create: {
              pageId: page.pageId,
              pageName,
              date: new Date(day.date),
              followers: day.followers || pageInfo.data?.followers_count || 0,
              followersNew: day.followersNew,
              reach: day.reach,
              impressions: day.impressions,
              engagement: day.engagement,
              views: day.views,
              reactions: day.reactions,
            },
          });
          snapshots++;
        }
      }

      let posts = 0;
      if (postsResult.ok) {
        const parsed = parsePostsResponse(postsResult.data);
        for (const post of parsed) {
          await prisma.postInsight.upsert({
            where: { postId: post.postId },
            update: {
              postMessage: post.message,
              comments: post.comments,
              shares: post.shares,
              reactions: post.reactions,
              lastSyncAt: new Date(),
            },
            create: {
              pageId: page.pageId,
              postId: post.postId,
              postMessage: post.message,
              postType: post.type,
              publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
              comments: post.comments,
              shares: post.shares,
              reactions: post.reactions,
            },
          });
          posts++;
        }
      }

      results.push({ page: page.name, snapshots, posts, ...(errors.length ? { error: errors.join('; ') } : {}) });
    } catch (e) {
      results.push({ page: page.name, snapshots: 0, posts: 0, error: String(e) });
    }
  }

  return results;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const secret = searchParams.get('secret');
  const type = searchParams.get('type') || 'all';

  if (secret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const results: Record<string, unknown> = { timestamp: new Date().toISOString() };

  if (type === 'all' || type === 'messenger') {
    try {
      const settings = await getChannelSettingsFromSheet();
      const fbPages = settings.items.filter(
        (ch) => (ch.platform === 'facebook_page' || ch.platform === 'fanpage') && ch.hasToken && ch.hasId
      );

      const messengerResults = [];
      let totalNewLeads = 0;
      for (const page of fbPages) {
        const token = page.raw?.token || page.raw?.access_token || '';
        if (!token || !page.pageId) continue;

        const result = await syncMessengerPage(page.pageId, String(token), page.name);
        messengerResults.push(result);
        totalNewLeads += result.newLeads;

        subscribePageToMessaging(page.pageId, String(token)).catch(() => {});
      }

      results.messenger = { pages: messengerResults.length, results: messengerResults, newLeads: totalNewLeads };
    } catch (e) {
      results.messenger = { error: String(e) };
    }
  }

  if (type === 'all' || type === 'ads') {
    try {
      const adsResults = await syncAdsCampaigns();
      results.ads = { accounts: adsResults.length, results: adsResults };
    } catch (e) {
      results.ads = { error: String(e) };
    }
  }

  if (type === 'all' || type === 'analytics') {
    try {
      const analyticsResults = await syncPageAnalytics();
      results.analytics = { pages: analyticsResults.length, results: analyticsResults };
    } catch (e) {
      results.analytics = { error: String(e) };
    }
  }

  return NextResponse.json({ ok: true, ...results });
}
