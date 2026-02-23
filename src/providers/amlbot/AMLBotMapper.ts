import { ComplianceCheck, PolicyConfig, RiskFlag } from '../../core/types.js';
import { AMLBotAddressCheckResponse } from './AMLBotTypes.js';

const blockedCategories = new Set(['sanctions']);

function normalizeCategory(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sanction')) return 'sanctions';
  if (n.includes('mixer') || n.includes('tumbl')) return 'mixer';
  if (n.includes('darknet')) return 'darknet';
  if (n.includes('scam') || n.includes('fraud')) return 'scam';
  if (n.includes('stolen')) return 'stolen_funds';
  return n.replace(/\s+/g, '_');
}

export class AMLBotMapper {
  static toCheck(response: AMLBotAddressCheckResponse, durationMs: number, policy: PolicyConfig): ComplianceCheck {
    const flags: RiskFlag[] = response.signals.map((signal) => ({
      category: normalizeCategory(signal.name),
      exposurePercent: signal.percentage,
      description: signal.description,
    }));

    const hasSanctions = flags.some((f) => blockedCategories.has(f.category));
    const highMixerExposure = flags.some((f) => f.category === 'mixer' && f.exposurePercent >= policy.mixerReviewThresholdPercent);

    let result: ComplianceCheck['result'] = 'clear';
    let reason: string | undefined;

    if (hasSanctions) {
      result = 'blocked';
      reason = 'Sanctions exposure detected by AMLBot';
    } else if (response.riskscore >= policy.amlbotBlockScoreThreshold) {
      result = 'blocked';
      reason = `AMLBot risk score ${response.riskscore} exceeds block threshold`;
    } else if (response.riskscore >= policy.amlbotReviewScoreThreshold || highMixerExposure) {
      result = 'review';
      reason = highMixerExposure
        ? `Mixer exposure exceeds ${policy.mixerReviewThresholdPercent}%`
        : `AMLBot risk score ${response.riskscore} exceeds review threshold`;
    } else if (response.riskscore > 0 || flags.length > 0) {
      result = 'flagged';
      reason = 'Risk indicators detected';
    }

    return {
      type: 'address_screening',
      provider: 'amlbot',
      targetAddress: response.address,
      result,
      riskScore: response.riskscore,
      flags,
      raw: response,
      durationMs,
      reason,
    };
  }
}
