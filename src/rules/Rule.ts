import { DatabaseClient } from '../core/interfaces.js';
import { PolicyConfig, RuleTrigger, TransferContext } from '../core/types.js';

export interface Rule {
  name: string;
  evaluate(context: TransferContext, deps: { db: DatabaseClient; policy: PolicyConfig }): Promise<RuleTrigger | null>;
}
