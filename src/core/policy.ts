import { PolicyConfig } from './types.js';

export const defaultPolicy: PolicyConfig = {
  version: '2026.02.0',
  mixerReviewThresholdPercent: 25,
  amlbotReviewScoreThreshold: 50,
  amlbotBlockScoreThreshold: 75,
  twoHopAmountThresholdUsd: 1000,
  twoHopScoreThreshold: 25,
  highValueThresholdUsd: 10000,
  travelRuleThresholdUsd: 1000,
  structuringCountThreshold: 3,
  structuringTimeWindowHours: 48,
  structuringSingleMinUsd: 8000,
  structuringSingleMaxUsd: 9999,
  velocityWindowHours: 24,
  velocityThresholdUsd: 25000,
};
