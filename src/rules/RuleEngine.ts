import { DatabaseClient } from '../core/interfaces.js';
import { PolicyConfig, RuleTrigger, TransferContext } from '../core/types.js';
import { Rule } from './Rule.js';

export class RuleEngine {
  constructor(
    private readonly rules: Rule[],
    private readonly db: DatabaseClient,
    private readonly policy: PolicyConfig,
  ) {}

  async evaluate(context: TransferContext): Promise<RuleTrigger[]> {
    const triggers: RuleTrigger[] = [];

    for (const rule of this.rules) {
      const trigger = await rule.evaluate(context, { db: this.db, policy: this.policy });
      if (trigger) {
        triggers.push(trigger);
      }
      if (trigger?.severity === 'block') {
        break;
      }
    }

    return triggers;
  }
}
