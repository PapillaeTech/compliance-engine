import { AMLBotAddressCheckRequest, AMLBotAddressCheckResponse } from './AMLBotTypes.js';

export interface AMLBotClientConfig {
  baseUrl: string;
  apiKey: string;
  requestTimeoutMs?: number;
  maxAttempts?: number;
}

export class AMLBotClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly requestTimeoutMs: number;
  private readonly maxAttempts: number;

  constructor(config: AMLBotClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.requestTimeoutMs = config.requestTimeoutMs ?? 10_000;
    this.maxAttempts = config.maxAttempts ?? 3;
  }

  async checkAddress(request: AMLBotAddressCheckRequest): Promise<AMLBotAddressCheckResponse> {
    return this.requestWithRetry<AMLBotAddressCheckResponse>('/check/address', {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(request),
    });
  }

  async checkTransaction(txHash: string, currency: string): Promise<AMLBotAddressCheckResponse> {
    return this.requestWithRetry<AMLBotAddressCheckResponse>('/check/transaction', {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ txHash, currency }),
    });
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Token ${this.apiKey}`,
    };
  }

  private async requestWithRetry<T>(path: string, init: RequestInit): Promise<T> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);

      try {
        const response = await fetch(`${this.baseUrl}${path}`, {
          ...init,
          signal: controller.signal,
        });

        if (!response.ok) {
          const retriable = response.status >= 500 || response.status === 429;
          if (retriable && attempt < this.maxAttempts) {
            await this.wait(this.backoffMs(attempt));
            continue;
          }
          throw new Error(`AMLBot request failed with status ${response.status}`);
        }

        return (await response.json()) as T;
      } catch (error) {
        lastError = error;
        if (attempt < this.maxAttempts) {
          await this.wait(this.backoffMs(attempt));
          continue;
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new Error(`AMLBot request failed after ${this.maxAttempts} attempts: ${String(lastError)}`);
  }

  private backoffMs(attempt: number): number {
    return Math.min(1000 * 2 ** (attempt - 1), 5000);
  }

  private async wait(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}
