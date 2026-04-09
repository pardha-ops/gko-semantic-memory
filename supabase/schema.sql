-- Enable pgvector extension
create extension if not exists vector;

-- Main failure memory table
create table failure_embeddings (
  id              uuid primary key default gen_random_uuid(),
  test_name       text not null,
  error_message   text not null,
  selector        text,
  stack_snippet   text,
  embedding       vector(1536),
  status          text default 'open',
  resolved_at     timestamptz,
  run_id          text,
  github_issue    text,
  created_at      timestamptz default now()
);

-- Index for fast cosine similarity search
create index on failure_embeddings
using ivfflat (embedding vector_cosine_ops)
with (lists = 10);

-- Function to find similar failures
create or replace function match_failures(
  query_embedding vector(1536),
  match_threshold float default 0.60,
  match_count     int default 3
)
returns table (
  id              uuid,
  test_name       text,
  error_message   text,
  selector        text,
  stack_snippet   text,
  status          text,
  resolved_at     timestamptz,
  run_id          text,
  created_at      timestamptz,
  similarity      float
)
language sql stable
as $$
  select
    id,
    test_name,
    error_message,
    selector,
    stack_snippet,
    status,
    resolved_at,
    run_id,
    created_at,
    1 - (embedding <=> query_embedding) as similarity
  from failure_embeddings
  where 1 - (embedding <=> query_embedding) > match_threshold
  order by embedding <=> query_embedding
  limit match_count;
$$;