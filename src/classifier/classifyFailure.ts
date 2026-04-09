import OpenAI from 'openai';
import * as dotenv from 'dotenv';
import { sendSlackAlert } from '../slack/slackNotifier';
import { FailureRecord } from '../reporter/failureReporter';

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface SimilarFailure {
  id: string;
  test_name: string;
  error_message: string;
  status: string;
  resolved_at: string | null;
  created_at: string;
  similarity: number;
}

export interface Classification {
  category: 'TEST_ISSUE' | 'REAL_BUG' | 'REGRESSION' | 'NEW_FAILURE';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  needsHuman: boolean;
  reasoning: string;
  recommendation: string;
}

export async function classifyFailure(
  failure: FailureRecord,
  similarFailures: SimilarFailure[]
): Promise<Classification> {

  const hasResolved = similarFailures.some(f => f.status === 'resolved');
  const hasOpen = similarFailures.some(f => f.status === 'open');
  const topSimilarity = similarFailures[0]?.similarity || 0;

  const similarContext = similarFailures.length > 0
    ? similarFailures.map((f, i) =>
        `Match ${i + 1} (${(f.similarity * 100).toFixed(0)}% similar):
         Test: ${f.test_name}
         Error: ${f.error_message}
         Status: ${f.status}
         Date: ${new Date(f.created_at).toLocaleDateString()}
         ${f.resolved_at ? `Resolved: ${new Date(f.resolved_at).toLocaleDateString()}` : ''}`
      ).join('\n\n')
    : 'No similar failures found in history. This is a new failure type.';

  const prompt = `You are a senior QA engineer analyzing a Playwright test failure.

NEW FAILURE:
Test: ${failure.testName}
Error: ${failure.errorMessage}
Selector: ${failure.selector}
Stack: ${failure.stackSnippet}

SIMILAR PAST FAILURES FROM MEMORY:
${similarContext}

Classify this failure into exactly one category:
- TEST_ISSUE: The test code is broken, not the application (bad selector, wrong assertion, test data issue)
- REAL_BUG: The application has a genuine bug the test correctly caught
- REGRESSION: This matches a previously resolved failure - the bug has returned
- NEW_FAILURE: No similar history, cannot determine cause yet

Respond with valid JSON only:
{
  "category": "TEST_ISSUE|REAL_BUG|REGRESSION|NEW_FAILURE",
  "confidence": "HIGH|MEDIUM|LOW",
  "needsHuman": true|false,
  "reasoning": "2-3 sentence explanation of your classification",
  "recommendation": "Specific action the engineer should take"
}

Rules for needsHuman:
- true if category is REGRESSION
- true if category is REAL_BUG with HIGH confidence
- true if category is NEW_FAILURE
- true if confidence is LOW
- false if category is TEST_ISSUE with HIGH confidence`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.1,
  });

  const classification: Classification = JSON.parse(
    response.choices[0].message.content || '{}'
  );

  console.log(`\n[GKO Classifier] ============================================`);
  console.log(`[GKO Classifier] Test: ${failure.testName}`);
  console.log(`[GKO Classifier] Category: ${classification.category}`);
  console.log(`[GKO Classifier] Confidence: ${classification.confidence}`);
  console.log(`[GKO Classifier] Needs Human: ${classification.needsHuman}`);
  console.log(`[GKO Classifier] Reasoning: ${classification.reasoning}`);
  console.log(`[GKO Classifier] Recommendation: ${classification.recommendation}`);
  console.log(`[GKO Classifier] ============================================\n`);

  if (classification.needsHuman) {
    await sendSlackAlert(failure, similarFailures, classification);
  }

  return classification;
}