const chainToCurrency: Record<string, string> = {
  ethereum: 'ETH',
  bitcoin: 'BTC',
  solana: 'SOL',
  polygon: 'MATIC',
  bsc: 'BNB',
};

export function toAmlbotCurrency(chain: string): string {
  return chainToCurrency[chain.toLowerCase()] ?? chain.toUpperCase();
}
