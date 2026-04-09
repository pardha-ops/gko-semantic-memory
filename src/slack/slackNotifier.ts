import axios from 'axios';
import * as dotenv from 'dotenv';
import { FailureRecord } from '../reporter/failureReporter';
import { SimilarFailure, Classification } from '../classifier/classifyFailure';

dotenv.config();

const CATEGORY_EMOJI: Record<string, string> = {
  REGRESSION:   '🔴',
  REAL_BUG:     '🟠',
  NEW_FAILURE:  '🟡',
  TEST_ISSUE:   '🔵',
};

const CATEGORY_LABEL: Record<string, string> = {
  REGRESSION:   'REGRESSION DETECTED',
  REAL_BUG:     'REAL BUG FOUND',
  NEW_FAILURE:  'NEW FAILURE TYPE',
  TEST_ISSUE:   'TEST ISSUE',
};

export async function sendSlackAlert(
  failure: FailureRecord,
  similarFailures: SimilarFailure[],
  classification: Classification
): Promise<void> {
  const emoji = CATEGORY_EMOJI[classification.category] || '⚪';
  const label = CATEGORY_LABEL[classification.category] || classification.category;

  const similarSection = similarFailures.length > 0
    ? similarFailures.map((f, i) =>
        `• *[${(f.similarity * 100).toFixed(0)}% match]* ${f.test_name} — _${f.status}_ — ${new Date(f.created_at).toLocaleDateString()}`
      ).join('\n')
    : '_No similar failures in memory. First occurrence._';

  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} HUMAN JUDGEMENT REQUIRED`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Category:*\n${label}` },
        { type: 'mrkdwn', text: `*Confidence:*\n${classification.confidence}` },
        { type: 'mrkdwn', text: `*Test:*\n${failure.testName}` },
        { type: 'mrkdwn', text: `*Run ID:*\n${failure.runId}` },
      ],
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Error:*\n\`\`\`${failure.errorMessage.slice(0, 300)}\`\`\``,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Similar Past Failures Found in Memory:*\n${similarSection}`,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Claude Assessment:*\n${classification.reasoning}`,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Recommendation:*\n${classification.recommendation}`,
      },
    },
    {
      type: 'divider',
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Repo:* <https://github.com/gatekeeperops/gko-semantic-memory|gatekeeperops/gko-semantic-memory>`,
      },
    },
  ];

  try {
    await axios.post(process.env.SLACK_WEBHOOK_URL!, { blocks });
    console.log(`[GKO Slack] Alert sent for: ${failure.testName}`);
  } catch (err) {
    console.error(`[GKO Slack] Failed to send alert:`, err);
  }
}