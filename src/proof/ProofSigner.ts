import { createHmac } from 'node:crypto';

export class ProofSigner {
  constructor(private readonly signingKey: string) {}

  sign(payload: string): string {
    return createHmac('sha256', this.signingKey).update(payload).digest('hex');
  }
}
