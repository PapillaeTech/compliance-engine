import { ComplianceCheck } from '../core/types.js';

export class SanctionsCache {
  private addresses: Set<string>;

  constructor(seedAddresses: string[] = []) {
    this.addresses = new Set(seedAddresses.map((a) => a.toLowerCase()));
  }

  has(address: string): boolean {
    return this.addresses.has(address.toLowerCase());
  }

  atomicSwap(nextAddresses: string[]): void {
    this.addresses = new Set(nextAddresses.map((a) => a.toLowerCase()));
  }

  createCheck(address: string, durationMs: number): ComplianceCheck {
    const blocked = this.has(address);
    return {
      type: 'local_sanctions_cache',
      provider: 'local_cache',
      targetAddress: address,
      result: blocked ? 'blocked' : 'clear',
      riskScore: blocked ? 100 : 0,
      flags: blocked
        ? [{ category: 'sanctions', exposurePercent: 100, description: 'Address found in local sanctions cache' }]
        : [],
      raw: { blocked },
      durationMs,
      reason: blocked ? 'Address found in local sanctions cache' : undefined,
    };
  }
}
