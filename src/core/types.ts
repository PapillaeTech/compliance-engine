export type CheckResult = 'clear' | 'flagged' | 'review' | 'blocked';
export type DecisionResult = 'clear' | 'review' | 'blocked';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RuleSeverity = 'info' | 'review' | 'block';

export interface TransferContext {
  transferId: string;
  userId: string;
  senderAddress: string;
  senderChain: string;
  recipientAddress: string;
  recipientChain: string;
  destinationChainId: number;
  amountUsd: number;
  tokenSymbol: string;
  initiatedBy: 'human' | 'agent';
  sessionKeyId?: string;
  txHash?: string;
  occurredAt?: string;
}

export interface RiskFlag {
  category: string;
  exposurePercent: number;
  description: string;
}

export interface ComplianceCheck {
  type: string;
  provider: string;
  targetAddress?: string;
  result: CheckResult;
  riskScore: number;
  flags: RiskFlag[];
  raw: unknown;
  durationMs: number;
  reason?: string;
  incomplete?: boolean;
}

export interface RuleTrigger {
  ruleName: string;
  severity: RuleSeverity;
  details: Record<string, unknown>;
}

export interface ComplianceDecision {
  allowed: boolean;
  decision: DecisionResult;
  combinedRiskScore: number;
  riskLevel: RiskLevel;
  reason?: string;
  flags: RiskFlag[];
  checks: ComplianceCheck[];
  ruleTriggers: RuleTrigger[];
  travelRuleApplies: boolean;
  proofBundleId: string;
}

export interface PolicyConfig {
  version: string;
  mixerReviewThresholdPercent: number;
  amlbotReviewScoreThreshold: number;
  amlbotBlockScoreThreshold: number;
  twoHopAmountThresholdUsd: number;
  twoHopScoreThreshold: number;
  highValueThresholdUsd: number;
  travelRuleThresholdUsd: number;
  structuringCountThreshold: number;
  structuringTimeWindowHours: number;
  structuringSingleMinUsd: number;
  structuringSingleMaxUsd: number;
  velocityWindowHours: number;
  velocityThresholdUsd: number;
}
