import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { FailureRecord } from '../reporter/failureReporter';
import { classifyFailure } from '../classifier/classifyFailure';

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!
);

export async function embedAndStoreFailure(failure: FailureRecord): Promise<void> {
  // Build the text we embed - combines all failure context
  const textToEmbed = `
    Test: ${failure.testName}
    Error: ${failure.errorMessage}
    Selector: ${failure.selector}
    Stack: ${failure.stackSnippet}
  `.trim();

  // Generate embedding via OpenAI
  const embeddingResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: textToEmbed,
  });

  const embedding = embeddingResponse.data[0].embedding;

  // Search for similar past failures BEFORE storing
  const { data: similarFailures } = await supabase.rpc('match_failures', {
    query_embedding: embedding,
    match_threshold: 0.60,
    match_count: 3,
  });

  // Store the new failure
  const { error } = await supabase.from('failure_embeddings').insert({
    test_name: failure.testName,
    error_message: failure.errorMessage,
    selector: failure.selector,
    stack_snippet: failure.stackSnippet,
    embedding,
    status: 'open',
    run_id: failure.runId,
  });

  if (error) throw new Error(`Supabase insert failed: ${error.message}`);

  // Classify and notify if needed
  if (similarFailures && similarFailures.length > 0) {
    console.log(`[GKO Embedder] Found ${similarFailures.length} similar past failures`);
    await classifyFailure(failure, similarFailures);
  } else {
    console.log(`[GKO Embedder] No similar failures found - this is a new failure type`);
    // New failure type also needs human attention
    await classifyFailure(failure, []);
  }
}