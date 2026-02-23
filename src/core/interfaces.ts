import { ComplianceCheck, RuleTrigger, TransferContext } from './types.js';

export interface Provider {
  name: string;
  checkAddress(address: string, chain: string): Promise<ComplianceCheck>;
  checkTransaction?(txHash: string, chain: string): Promise<ComplianceCheck>;
}

export interface DatabaseClient {
  getRecentTransfers(userId: string, sinceIso: string): Promise<Array<{ amountUsd: number; occurredAt: string }>>;
}

export interface ComplianceChecksRepository {
  saveMany(transferId: string, checks: ComplianceCheck[]): Promise<void>;
}

export interface ComplianceProofsRepository {
  saveProof(proof: Record<string, unknown>): Promise<void>;
}

export interface AmlAlertsRepository {
  createAlert(transferId: string, trigger: RuleTrigger): Promise<void>;
}

export interface FlaggedAddressesRepository {
  hasAddress(address: string): Promise<boolean>;
  findByAddress(address: string): Promise<Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>>;
  upsertMany(entries: Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>): Promise<void>;
}

export interface SanctionsMetadataRepository {
  updateSourceMeta(meta: {
    source: string;
    fetchedAt: string;
    checksum: string;
    entryCount: number;
    success: boolean;
    error?: string;
  }): Promise<void>;
  getLastChecksum(source: string): Promise<string | undefined>;
}
