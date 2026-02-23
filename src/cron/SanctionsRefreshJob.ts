import { createHash } from 'node:crypto';
import { FlaggedAddressesRepository, SanctionsMetadataRepository } from '../core/interfaces.js';

export interface SanctionsSource {
  name: string;
  url: string;
  parser: (content: string) => Array<{ address: string; chain: string; flagType: string; source: string; confidenceScore: number; notes?: string }>;
}

export class SanctionsRefreshJob {
  constructor(
    private readonly sources: SanctionsSource[],
    private readonly flaggedAddressesRepository: FlaggedAddressesRepository,
    private readonly metadataRepository: SanctionsMetadataRepository,
  ) {}

  async run(): Promise<void> {
    for (const source of this.sources) {
      try {
        const response = await fetch(source.url);
        if (!response.ok) throw new Error(`Failed to fetch ${source.name}: ${response.status}`);
        const content = await response.text();
        const checksum = createHash('sha256').update(content).digest('hex');

        const lastChecksum = await this.metadataRepository.getLastChecksum(source.name);
        if (lastChecksum === checksum) {
          await this.metadataRepository.updateSourceMeta({
            source: source.name,
            fetchedAt: new Date().toISOString(),
            checksum,
            entryCount: 0,
            success: true,
          });
          continue;
        }

        const entries = source.parser(content).map((e) => ({ ...e, address: e.address.toLowerCase() }));
        await this.flaggedAddressesRepository.upsertMany(entries);

        await this.metadataRepository.updateSourceMeta({
          source: source.name,
          fetchedAt: new Date().toISOString(),
          checksum,
          entryCount: entries.length,
          success: true,
        });
      } catch (error) {
        await this.metadataRepository.updateSourceMeta({
          source: source.name,
          fetchedAt: new Date().toISOString(),
          checksum: '',
          entryCount: 0,
          success: false,
          error: String(error),
        });
      }
    }
  }
}
