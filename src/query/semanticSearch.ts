import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!
);

// Standalone demo: query the memory with any text
async function searchFailureMemory(query: string) {
  console.log(`\n[GKO Memory] Searching for: "${query}"`);

  const embeddingResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: query,
  });

  const embedding = embeddingResponse.data[0].embedding;

  const { data, error } = await supabase.rpc('match_failures', {
    query_embedding: embedding,
    match_threshold: 0.50,
    match_count: 5,
  });

  if (error) {
    console.error('[GKO Memory] Search failed:', error);
    return;
  }

  if (!data || data.length === 0) {
    console.log('[GKO Memory] No similar failures found');
    return;
  }

  console.log(`\n[GKO Memory] Found ${data.length} similar failures:\n`);
  data.forEach((f: any, i: number) => {
    console.log(`${i + 1}. Similarity: ${(f.similarity * 100).toFixed(1)}%`);
    console.log(`   Test: ${f.test_name}`);
    console.log(`   Error: ${f.error_message.slice(0, 100)}`);
    console.log(`   Status: ${f.status}`);
    console.log(`   Date: ${new Date(f.created_at).toLocaleDateString()}`);
    console.log('');
  });
}

// Run the demo query
searchFailureMemory('checkout button not found timeout')
  .then(() => searchFailureMemory('cart items not displaying correctly'))
  .catch(console.error);