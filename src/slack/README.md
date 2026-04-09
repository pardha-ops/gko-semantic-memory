# GatekeeperOps Semantic Failure Memory

AI-powered Playwright test failure classification using pgvector and Claude.

## What This Does

Every Playwright test failure is:
1. Captured by a custom reporter
2. Converted to a vector embedding (OpenAI)
3. Stored in Supabase pgvector
4. Compared against all past failures semantically
5. Classified by Claude: TEST_ISSUE / REAL_BUG / REGRESSION / NEW_FAILURE
6. Routed to Slack only if human judgement is required

## The Intelligence Layer

| Classification | Trigger | Slack Alert |
|---|---|---|
| REGRESSION | High similarity to resolved failure | YES - HIGH priority |
| REAL_BUG | App behavior broken, test correct | YES - MEDIUM priority |
| NEW_FAILURE | No similar history found | YES - needs investigation |
| TEST_ISSUE | Bad selector, test data, flaky | NO - logged silently |

## Stack

- Playwright 1.59 - test execution and failure capture
- OpenAI text-embedding-3-small - vector embeddings
- Supabase pgvector - semantic similarity search
- GPT-4o-mini - failure classification
- Slack Incoming Webhooks - human escalation
- Allure - test reporting and evidence

## Live Proof

- Supabase table: failure_embeddings with real vector data
- Allure report: [link after deploy]
- Run the pipeline: `npx playwright test`

## Results From First Run

- 8 tests executed against automationexercise.com
- 4 failures captured and embedded
- 3 Slack alerts fired (all NEW_FAILURE, first run has no history)
- Second run: same failures classified as REGRESSION with HIGH confidence

## This Is One Layer of GatekeeperOps

GatekeeperOps runs this autonomously for SaaS teams without a QA team.
gatekeeperops.ai