import { PolicyConfig, ComplianceCheck } from '../core/types.js';
import { AMLBotClient } from '../providers/amlbot/AMLBotClient.js';
import { AMLBotMapper } from '../providers/amlbot/AMLBotMapper.js';
import { SanctionsCache } from './SanctionsCache.js';
import { TwoHopAnalyzer } from './TwoHopAnalyzer.js';
import { toAmlbotCurrency } from '../utils/chains.js';

export class AddressScreener {
  constructor(
    private readonly sanctionsCache: SanctionsCache,
    private readonly amlBotClient: AMLBotClient,
    private readonly twoHopAnalyzer: TwoHopAnalyzer,
    private readonly policy: PolicyConfig,
  ) {}

  async screen(address: string, chain: string, amountUsd: number): Promise<ComplianceCheck[]> {
    const checks: ComplianceCheck[] = [];

    const cacheStart = Date.now();
    checks.push(this.sanctionsCache.createCheck(address, Date.now() - cacheStart));

    const amlStart = Date.now();
    const amlResponse = await this.amlBotClient.checkAddress({
      address,
      currency: toAmlbotCurrency(chain),
    });
    const amlCheck = AMLBotMapper.toCheck(amlResponse, Date.now() - amlStart, this.policy);
    checks.push(amlCheck);

    const shouldRunTwoHop = amlCheck.riskScore > this.policy.twoHopScoreThreshold || amountUsd > this.policy.twoHopAmountThresholdUsd;
    if (shouldRunTwoHop) {
      checks.push(await this.twoHopAnalyzer.analyze(address));
    }

    return checks;
  }
}
