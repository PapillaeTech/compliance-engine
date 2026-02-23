import { DatabaseClient, ComplianceChecksRepository, ComplianceProofsRepository, AmlAlertsRepository } from './interfaces.js';
import { ComplianceDecision, PolicyConfig, TransferContext } from './types.js';
import { defaultPolicy } from './policy.js';
import { AddressScreener } from '../screening/AddressScreener.js';
import { RuleEngine } from '../rules/RuleEngine.js';
import { RiskEvaluator } from './RiskEvaluator.js';
import { ProofBuilder } from '../proof/ProofBuilder.js';
import {
  HighValueRule,
  NewAccountLargeTransferRule,
  RapidRoundTripRule,
  SanctionedCorridorRule,
  StructuringRule,
  VelocityBreachRule,
} from '../rules/DefaultRules.js';

export interface ComplianceEngineDeps {
  addressScreener: AddressScreener;
  db: DatabaseClient;
  checksRepository: ComplianceChecksRepository;
  proofsRepository: ComplianceProofsRepository;
  alertsRepository: AmlAlertsRepository;
  proofBuilder: ProofBuilder;
  policy?: PolicyConfig;
  logger?: { info: (msg: string, ctx?: unknown) => void; warn: (msg: string, ctx?: unknown) => void; error: (msg: string, ctx?: unknown) => void };
}

export class ComplianceEngine {
  private readonly policy: PolicyConfig;
  private readonly ruleEngine: RuleEngine;
  private readonly evaluator: RiskEvaluator;
  private readonly logger: NonNullable<ComplianceEngineDeps['logger']>;

  constructor(private readonly deps: ComplianceEngineDeps) {
    this.policy = deps.policy ?? defaultPolicy;
    this.ruleEngine = new RuleEngine(
      [
        new SanctionedCorridorRule(),
        new HighValueRule(),
        new VelocityBreachRule(),
        new StructuringRule(),
        new NewAccountLargeTransferRule(),
        new RapidRoundTripRule(),
      ],
      deps.db,
      this.policy,
    );
    this.evaluator = new RiskEvaluator(this.policy);
    this.logger =
      deps.logger ??
      ({
        info: (_msg: string) => undefined,
        warn: (_msg: string) => undefined,
        error: (_msg: string) => undefined,
      } as const);
  }

  async check(context: TransferContext): Promise<ComplianceDecision> {
    const startedAt = Date.now();

    const [senderChecksResult, recipientChecksResult] = await Promise.allSettled([
      this.deps.addressScreener.screen(context.senderAddress, context.senderChain, context.amountUsd),
      this.deps.addressScreener.screen(context.recipientAddress, context.recipientChain, context.amountUsd),
    ]);

    const checks = [];
    if (senderChecksResult.status === 'fulfilled') checks.push(...senderChecksResult.value);
    else {
      checks.push({
        type: 'address_screening',
        provider: 'amlbot',
        result: 'review' as const,
        riskScore: 50,
        flags: [{ category: 'provider_failure', exposurePercent: 0, description: 'Sender address screening failed' }],
        raw: { error: String(senderChecksResult.reason) },
        durationMs: 0,
        reason: 'Sender screening incomplete due to provider failure',
        incomplete: true,
      });
      this.logger.error('Sender screening failed', { transferId: context.transferId, error: senderChecksResult.reason });
    }

    if (recipientChecksResult.status === 'fulfilled') checks.push(...recipientChecksResult.value);
    else {
      checks.push({
        type: 'address_screening',
        provider: 'amlbot',
        result: 'review' as const,
        riskScore: 50,
        flags: [{ category: 'provider_failure', exposurePercent: 0, description: 'Recipient address screening failed' }],
        raw: { error: String(recipientChecksResult.reason) },
        durationMs: 0,
        reason: 'Recipient screening incomplete due to provider failure',
        incomplete: true,
      });
      this.logger.error('Recipient screening failed', { transferId: context.transferId, error: recipientChecksResult.reason });
    }

    const ruleTriggers = await this.ruleEngine.evaluate(context);

    const placeholderProofId = 'pending';
    const provisional = this.evaluator.evaluate(context, checks, ruleTriggers, placeholderProofId);

    const proof = this.deps.proofBuilder.build(context, checks, ruleTriggers, {
      allowed: provisional.allowed,
      decision: provisional.decision,
      combinedRiskScore: provisional.combinedRiskScore,
      riskLevel: provisional.riskLevel,
      reason: provisional.reason,
      flags: provisional.flags,
      checks: provisional.checks,
      ruleTriggers: provisional.ruleTriggers,
      travelRuleApplies: provisional.travelRuleApplies,
    });

    const finalDecision: ComplianceDecision = {
      ...provisional,
      proofBundleId: proof.proofId,
    };

    await this.deps.checksRepository.saveMany(context.transferId, checks);
    await this.deps.proofsRepository.saveProof({
      ...proof,
      decision: finalDecision,
    });

    for (const trigger of ruleTriggers.filter((t) => t.severity === 'review' || t.severity === 'block')) {
      await this.deps.alertsRepository.createAlert(context.transferId, trigger);
    }

    const totalMs = Date.now() - startedAt;
    if (totalMs > 10_000) {
      this.logger.error('Compliance check exceeded 10s threshold', { transferId: context.transferId, durationMs: totalMs });
    } else if (totalMs > 3_000) {
      this.logger.warn('Compliance check exceeded 3s threshold', { transferId: context.transferId, durationMs: totalMs });
    } else {
      this.logger.info('Compliance check completed', { transferId: context.transferId, durationMs: totalMs });
    }

    return finalDecision;
  }
}
