import { ComplianceCheck, ComplianceDecision, PolicyConfig, RiskFlag, RuleTrigger, TransferContext } from './types.js';

function toRiskLevel(score: number): ComplianceDecision['riskLevel'] {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

export class RiskEvaluator {
  constructor(private readonly policy: PolicyConfig) {}

  evaluate(
    context: TransferContext,
    checks: ComplianceCheck[],
    ruleTriggers: RuleTrigger[],
    proofBundleId: string,
  ): ComplianceDecision {
    const allFlags: RiskFlag[] = checks.flatMap((c) => c.flags);

    for (const check of checks) {
      if (check.result === 'blocked') {
        return {
          allowed: false,
          decision: 'blocked',
          combinedRiskScore: Math.max(...checks.map((c) => c.riskScore), 0),
          riskLevel: 'critical',
          reason: check.reason ?? `${check.type} returned blocked`,
          flags: allFlags,
          checks,
          ruleTriggers,
          travelRuleApplies: context.amountUsd >= this.policy.travelRuleThresholdUsd,
          proofBundleId,
        };
      }
    }

    const hasRuleBlock = ruleTriggers.find((r) => r.severity === 'block');
    if (hasRuleBlock) {
      return {
        allowed: false,
        decision: 'blocked',
        combinedRiskScore: Math.max(...checks.map((c) => c.riskScore), 90),
        riskLevel: 'critical',
        reason: `Rule blocked transfer: ${hasRuleBlock.ruleName}`,
        flags: allFlags,
        checks,
        ruleTriggers,
        travelRuleApplies: context.amountUsd >= this.policy.travelRuleThresholdUsd,
        proofBundleId,
      };
    }

    const hasReviewCheck = checks.find((c) => c.result === 'review');
    const hasReviewRule = ruleTriggers.find((r) => r.severity === 'review');

    const combinedRiskScore = Math.max(...checks.map((c) => c.riskScore), 0);
    const decision: ComplianceDecision['decision'] = hasReviewCheck || hasReviewRule ? 'review' : 'clear';

    return {
      allowed: decision === 'clear',
      decision,
      combinedRiskScore,
      riskLevel: toRiskLevel(combinedRiskScore),
      reason: hasReviewCheck?.reason ?? (hasReviewRule ? `Rule triggered review: ${hasReviewRule.ruleName}` : undefined),
      flags: allFlags,
      checks,
      ruleTriggers,
      travelRuleApplies: context.amountUsd >= this.policy.travelRuleThresholdUsd,
      proofBundleId,
    };
  }
}
