import { Rule } from './Rule.js';
import { RuleTrigger } from '../core/types.js';
import { TransferContext } from '../core/types.js';

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export class SanctionedCorridorRule implements Rule {
  name = 'sanctioned_corridor';
  private readonly sanctionedChainIds = new Set<number>([666, 999]);

  async evaluate(context: TransferContext, _deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    if (this.sanctionedChainIds.has(context.destinationChainId)) {
      return {
        ruleName: this.name,
        severity: 'block',
        details: { destinationChainId: context.destinationChainId },
      };
    }
    return null;
  }
}

export class HighValueRule implements Rule {
  name = 'high_value_transfer';

  async evaluate(context: TransferContext, deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    if (context.amountUsd >= deps.policy.highValueThresholdUsd) {
      return {
        ruleName: this.name,
        severity: 'review',
        details: {
          amountUsd: context.amountUsd,
          threshold: deps.policy.highValueThresholdUsd,
        },
      };
    }
    return null;
  }
}

export class VelocityBreachRule implements Rule {
  name = 'velocity_breach';

  async evaluate(context: TransferContext, deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    const since = hoursAgo(deps.policy.velocityWindowHours);
    const recent = await deps.db.getRecentTransfers(context.userId, since);
    const total = recent.reduce((sum, t) => sum + t.amountUsd, 0) + context.amountUsd;

    if (total >= deps.policy.velocityThresholdUsd) {
      return {
        ruleName: this.name,
        severity: 'review',
        details: {
          windowHours: deps.policy.velocityWindowHours,
          totalUsd: total,
          thresholdUsd: deps.policy.velocityThresholdUsd,
        },
      };
    }
    return null;
  }
}

export class StructuringRule implements Rule {
  name = 'structuring';

  async evaluate(context: TransferContext, deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    const since = hoursAgo(deps.policy.structuringTimeWindowHours);
    const recent = await deps.db.getRecentTransfers(context.userId, since);
    const nearThresholdTransfers = [context.amountUsd, ...recent.map((t) => t.amountUsd)].filter(
      (amount) => amount >= deps.policy.structuringSingleMinUsd && amount <= deps.policy.structuringSingleMaxUsd,
    );

    if (nearThresholdTransfers.length >= deps.policy.structuringCountThreshold) {
      return {
        ruleName: this.name,
        severity: 'review',
        details: {
          count: nearThresholdTransfers.length,
          thresholdCount: deps.policy.structuringCountThreshold,
          windowHours: deps.policy.structuringTimeWindowHours,
          minUsd: deps.policy.structuringSingleMinUsd,
          maxUsd: deps.policy.structuringSingleMaxUsd,
        },
      };
    }

    return null;
  }
}

export class NewAccountLargeTransferRule implements Rule {
  name = 'new_account_large_transfer';

  async evaluate(context: TransferContext, _deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    // Placeholder: account age is not yet available in TransferContext.
    if (context.amountUsd >= 20_000) {
      return {
        ruleName: this.name,
        severity: 'review',
        details: { amountUsd: context.amountUsd, note: 'Account age data not provided; fallback heuristic applied' },
      };
    }
    return null;
  }
}

export class RapidRoundTripRule implements Rule {
  name = 'rapid_round_trip';

  async evaluate(_context: TransferContext, _deps: Parameters<Rule['evaluate']>[1]): Promise<RuleTrigger | null> {
    // Placeholder for future implementation requiring directional transfer graph.
    return null;
  }
}
