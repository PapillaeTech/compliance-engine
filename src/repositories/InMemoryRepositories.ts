import {
  AmlAlertsRepository,
  ComplianceChecksRepository,
  ComplianceProofsRepository,
  DatabaseClient,
  FlaggedAddressesRepository,
  SanctionsMetadataRepository,
} from '../core/interfaces.js';
import { ComplianceCheck, RuleTrigger } from '../core/types.js';

export class InMemoryDatabaseClient implements DatabaseClient {
  private readonly transferHistory = new Map<string, Array<{ amountUsd: number; occurredAt: string }>>();

  addTransfer(userId: string, amountUsd: number, occurredAt: string): void {
    const list = this.transferHistory.get(userId) ?? [];
    list.push({ amountUsd, occurredAt });
    this.transferHistory.set(userId, list);
  }

  async getRecentTransfers(userId: string, sinceIso: string): Promise<Array<{ amountUsd: number; occurredAt: string }>> {
    const sinceTs = Date.parse(sinceIso);
    const list = this.transferHistory.get(userId) ?? [];
    return list.filter((x) => Date.parse(x.occurredAt) >= sinceTs);
  }
}

export class InMemoryComplianceChecksRepository implements ComplianceChecksRepository {
  readonly rows: Array<{ transferId: string; check: ComplianceCheck }> = [];

  async saveMany(transferId: string, checks: ComplianceCheck[]): Promise<void> {
    for (const check of checks) {
      this.rows.push({ transferId, check });
    }
  }
}

export class InMemoryComplianceProofsRepository implements ComplianceProofsRepository {
  readonly rows: Record<string, unknown>[] = [];

  async saveProof(proof: Record<string, unknown>): Promise<void> {
    this.rows.push(proof);
  }
}

export class InMemoryAmlAlertsRepository implements AmlAlertsRepository {
  readonly rows: Array<{ transferId: string; trigger: RuleTrigger; status: string }> = [];

  async createAlert(transferId: string, trigger: RuleTrigger): Promise<void> {
    this.rows.push({ transferId, trigger, status: 'open' });
  }
}

export class InMemoryFlaggedAddressesRepository implements FlaggedAddressesRepository {
  private readonly byAddress = new Map<string, Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>>();

  async hasAddress(address: string): Promise<boolean> {
    return this.byAddress.has(address.toLowerCase());
  }

  async findByAddress(address: string): Promise<Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>> {
    return this.byAddress.get(address.toLowerCase()) ?? [];
  }

  async upsertMany(entries: Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>): Promise<void> {
    for (const entry of entries) {
      const key = entry.address.toLowerCase();
      const list = this.byAddress.get(key) ?? [];
      const existingIndex = list.findIndex((x) => x.flagType === entry.flagType && x.source === entry.source);
      if (existingIndex >= 0) list[existingIndex] = entry;
      else list.push(entry);
      this.byAddress.set(key, list);
    }
  }
}

export class InMemorySanctionsMetadataRepository implements SanctionsMetadataRepository {
  private readonly meta = new Map<string, { checksum: string } & Record<string, unknown>>();

  async updateSourceMeta(meta: {
    source: string;
    fetchedAt: string;
    checksum: string;
    entryCount: number;
    success: boolean;
    error?: string;
  }): Promise<void> {
    this.meta.set(meta.source, meta);
  }

  async getLastChecksum(source: string): Promise<string | undefined> {
    const row = this.meta.get(source);
    return row?.checksum as string | undefined;
  }
}
