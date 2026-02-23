import { ComplianceEngine } from './ComplianceEngine.js';
import { defaultPolicy } from './policy.js';
import { PolicyConfig } from './types.js';
import { AMLBotClient } from '../providers/amlbot/AMLBotClient.js';
import { SanctionsCache } from '../screening/SanctionsCache.js';
import { TwoHopAnalyzer } from '../screening/TwoHopAnalyzer.js';
import { AddressScreener } from '../screening/AddressScreener.js';
import { ProofSigner } from '../proof/ProofSigner.js';
import { ProofBuilder } from '../proof/ProofBuilder.js';
import {
  InMemoryAmlAlertsRepository,
  InMemoryComplianceChecksRepository,
  InMemoryComplianceProofsRepository,
  InMemoryDatabaseClient,
  InMemoryFlaggedAddressesRepository,
} from '../repositories/InMemoryRepositories.js';
import {
  AmlAlertsRepository,
  ComplianceChecksRepository,
  ComplianceProofsRepository,
  DatabaseClient,
  FlaggedAddressesRepository,
} from './interfaces.js';

export interface CreateComplianceEngineConfig {
  amlBotApiKey: string;
  amlBotBaseUrl: string;
  proofSigningKey: string;
  policy?: PolicyConfig;
  seedSanctionsAddresses?: string[];
  db?: DatabaseClient;
  checksRepository?: ComplianceChecksRepository;
  proofsRepository?: ComplianceProofsRepository;
  alertsRepository?: AmlAlertsRepository;
  flaggedAddressesRepository?: FlaggedAddressesRepository;
  logger?: { info: (msg: string, ctx?: unknown) => void; warn: (msg: string, ctx?: unknown) => void; error: (msg: string, ctx?: unknown) => void };
}

export function createComplianceEngine(config: CreateComplianceEngineConfig): ComplianceEngine {
  const policy = config.policy ?? defaultPolicy;
  const db = config.db ?? new InMemoryDatabaseClient();
  const checksRepository = config.checksRepository ?? new InMemoryComplianceChecksRepository();
  const proofsRepository = config.proofsRepository ?? new InMemoryComplianceProofsRepository();
  const alertsRepository = config.alertsRepository ?? new InMemoryAmlAlertsRepository();
  const flaggedAddressesRepository = config.flaggedAddressesRepository ?? new InMemoryFlaggedAddressesRepository();

  const amlBotClient = new AMLBotClient({
    baseUrl: config.amlBotBaseUrl,
    apiKey: config.amlBotApiKey,
  });
  const sanctionsCache = new SanctionsCache(config.seedSanctionsAddresses ?? []);
  const twoHopAnalyzer = new TwoHopAnalyzer(flaggedAddressesRepository);
  const addressScreener = new AddressScreener(sanctionsCache, amlBotClient, twoHopAnalyzer, policy);

  const proofSigner = new ProofSigner(config.proofSigningKey);
  const proofBuilder = new ProofBuilder(proofSigner, policy);

  return new ComplianceEngine({
    addressScreener,
    db,
    checksRepository,
    proofsRepository,
    alertsRepository,
    proofBuilder,
    policy,
    logger: config.logger,
  });
}
