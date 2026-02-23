import { ComplianceCheck } from '../core/types.js';
import { FlaggedAddressesRepository } from '../core/interfaces.js';

export interface TwoHopAnalysisConfig {
  timeoutMs?: number;
}

export class TwoHopAnalyzer {
  private readonly timeoutMs: number;

  constructor(
    private readonly flaggedAddressesRepository: FlaggedAddressesRepository,
    config: TwoHopAnalysisConfig = {},
  ) {
    this.timeoutMs = config.timeoutMs ?? 4_000;
  }

  async analyze(address: string): Promise<ComplianceCheck> {
    const startedAt = Date.now();

    try {
      const result = await this.withTimeout(this.compute(address), this.timeoutMs);
      return {
        type: 'two_hop_analysis',
        provider: 'rpc_free_tier',
        targetAddress: address,
        result: result.hopOneSanctions ? 'review' : result.flags.length > 0 ? 'flagged' : 'clear',
        riskScore: result.hopOneSanctions ? 70 : result.flags.length > 0 ? 35 : 0,
        flags: result.flags,
        raw: result.raw,
        durationMs: Date.now() - startedAt,
        reason: result.hopOneSanctions ? 'Direct counterparty exposure to sanctions-listed address' : undefined,
      };
    } catch (_error) {
      return {
        type: 'two_hop_analysis',
        provider: 'rpc_free_tier',
        targetAddress: address,
        result: 'review',
        riskScore: 50,
        flags: [{ category: 'analysis_incomplete', exposurePercent: 0, description: 'Two-hop analysis timed out or failed' }],
        raw: { incomplete: true },
        durationMs: Date.now() - startedAt,
        reason: 'Two-hop analysis incomplete',
        incomplete: true,
      };
    }
  }

  private async compute(address: string): Promise<{ hopOneSanctions: boolean; flags: ComplianceCheck['flags']; raw: unknown }> {
    const matches = await this.flaggedAddressesRepository.findByAddress(address);
    const hopOneSanctions = matches.some((m) => m.flagType.toLowerCase().includes('sanction'));
    const flags = matches.map((m) => ({
      category: `hop_one_${m.flagType}`,
      exposurePercent: m.confidenceScore,
      description: `Linked to flagged address source=${m.source}`,
    }));

    return {
      hopOneSanctions,
      flags,
      raw: { matchesCount: matches.length, matches },
    };
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timeout')), timeoutMs);
      promise
        .then((value) => {
          clearTimeout(timer);
          resolve(value);
        })
        .catch((error) => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }
}
