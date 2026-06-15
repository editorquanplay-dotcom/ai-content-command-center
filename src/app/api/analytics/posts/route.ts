import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { getPagePosts, parsePostsResponse } from '@/lib/facebook-page-analytics';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const pageId = searchParams.get('page_id');

  const where = pageId ? { pageId } : {};
  const posts = await prisma.postInsight.findMany({
    where,
    orderBy: { publishedAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ ok: true, posts });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { page_id, page_token, limit } = body;

  if (!page_id || !page_token) {
    return NextResponse.json({ ok: false, error: 'page_id and page_token required' }, { status: 400 });
  }

  const postsResult = await getPagePosts(page_id, page_token, limit || 25);
  if (!postsResult.ok) {
    return NextResponse.json({ ok: false, error: postsResult.error }, { status: 400 });
  }

  const parsed = parsePostsResponse(postsResult.data);
  let synced = 0;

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
        pageId: page_id,
        postId: post.postId,
        postMessage: post.message,
        postType: post.type,
        publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
        comments: post.comments,
        shares: post.shares,
        reactions: post.reactions,
      },
    });
    synced++;
  }

  return NextResponse.json({ ok: true, synced });
}
