export interface AMLBotAddressCheckRequest {
  address: string;
  currency: string;
}

export interface AMLBotSignal {
  name: string;
  description: string;
  percentage: number;
}

export interface AMLBotAddressCheckResponse {
  address: string;
  currency: string;
  riskscore: number;
  status: string;
  signals: AMLBotSignal[];
  report_url?: string;
}
