CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE "MemoryItem" ADD COLUMN IF NOT EXISTS embedding vector(1536);

-- Optional index for semantic search. Run after some data exists if migration is slow.
-- CREATE INDEX IF NOT EXISTS memory_items_embedding_idx
-- ON "MemoryItem" USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

CREATE OR REPLACE FUNCTION match_memory_items(
  query_embedding vector(1536),
  match_workspace_id text,
  match_count int DEFAULT 5
)
RETURNS TABLE (
  id text,
  title text,
  content text,
  metadata jsonb,
  similarity float
)
LANGUAGE sql STABLE
AS $$
  SELECT
    m.id,
    m.title,
    m.content,
    m.metadata,
    1 - (m.embedding <=> query_embedding) AS similarity
  FROM "MemoryItem" m
  WHERE m."workspaceId" = match_workspace_id
    AND m.embedding IS NOT NULL
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
$$;
