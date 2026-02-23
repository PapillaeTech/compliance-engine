import { randomUUID } from 'node:crypto';
import { ComplianceCheck, ComplianceDecision, PolicyConfig, RuleTrigger, TransferContext } from '../core/types.js';
import { ProofSigner } from './ProofSigner.js';

export interface ProofBundle {
  proofId: string;
  transferId: string;
  generatedAt: string;
  policyVersion: string;
  context: TransferContext;
  checks: ComplianceCheck[];
  ruleTriggers: RuleTrigger[];
  decision: Omit<ComplianceDecision, 'proofBundleId'>;
  signedHash: string;
}

export class ProofBuilder {
  constructor(
    private readonly signer: ProofSigner,
    private readonly policy: PolicyConfig,
  ) {}

  build(context: TransferContext, checks: ComplianceCheck[], ruleTriggers: RuleTrigger[], decision: Omit<ComplianceDecision, 'proofBundleId'>): ProofBundle {
    const proofId = randomUUID();
    const generatedAt = new Date().toISOString();

    const unsigned = {
      proofId,
      transferId: context.transferId,
      generatedAt,
      policyVersion: this.policy.version,
      context,
      checks,
      ruleTriggers,
      decision,
    };

    const signedHash = this.signer.sign(JSON.stringify(unsigned));

    return {
      ...unsigned,
      signedHash,
    };
  }
}
