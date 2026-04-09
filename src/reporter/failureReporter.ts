import { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { embedAndStoreFailure } from '../embedder/embedFailure';

export interface FailureRecord {
  testName: string;
  errorMessage: string;
  selector: string;
  stackSnippet: string;
  runId: string;
}

class FailureReporter implements Reporter {
  private runId: string;

  constructor() {
    this.runId = `run_${Date.now()}`;
  }

  async onTestEnd(test: TestCase, result: TestResult) {
    if (result.status !== 'failed') return;

    const error = result.errors[0];
    const errorMessage = error?.message || 'Unknown error';
    const stackSnippet = error?.stack?.split('\n').slice(0, 5).join('\n') || '';

    // Extract selector from error message if present
    const selectorMatch = errorMessage.match(/selector[:\s]+["']?([^"'\n]+)["']?/i) ||
                          errorMessage.match(/locator\('([^']+)'\)/) ||
                          errorMessage.match(/waiting for\s+([^\s]+)/i);
    const selector = selectorMatch?.[1] || 'unknown';

    const failure: FailureRecord = {
      testName: test.title,
      errorMessage: errorMessage.slice(0, 500),
      selector,
      stackSnippet: stackSnippet.slice(0, 300),
      runId: this.runId,
    };

    console.log(`\n[GKO Reporter] Failure captured: ${test.title}`);
    console.log(`[GKO Reporter] Embedding and storing in pgvector...`);

    try {
      await embedAndStoreFailure(failure);
      console.log(`[GKO Reporter] Stored successfully in Supabase`);
    } catch (err) {
      console.error(`[GKO Reporter] Storage failed:`, err);
    }
  }
}

export default FailureReporter;