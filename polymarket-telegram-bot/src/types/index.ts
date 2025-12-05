// Polymarket Types

export interface PolymarketMarket {
  id: string;
  question: string;
  description: string;
  outcomes: string[];
  outcomePrices: string[];
  volume: string;
  liquidity: string;
  endDate: string;
  active: boolean;
  closed: boolean;
  conditionId: string;
  slug: string;
}

export interface PolymarketPosition {
  marketId: string;
  market?: PolymarketMarket;
  outcome: string;
  size: string;
  avgPrice: string;
  currentPrice: string;
  potentialPayout: string;
  upsideMultiple: number;
}

export interface PolymarketTrade {
  id: string;
  marketId: string;
  market?: PolymarketMarket;
  maker: string;
  taker: string;
  side: 'BUY' | 'SELL';
  outcome: string;
  price: string;
  size: string;
  timestamp: number;
  transactionHash: string;
}

export interface TrackedAccount {
  address: string;
  firstSeenAt: number;
  initialFunding: string;
  currentBalance: string;
  lastActivityAt: number;
  totalTrades: number;
  positions: PolymarketPosition[];
  isNewlyFunded: boolean;
  fundingSource?: string;
}

export interface HighUpsideBet {
  account: TrackedAccount;
  trade: PolymarketTrade;
  market: PolymarketMarket;
  upsideMultiple: number;
  potentialPayout: string;
  betAmount: string;
  probability: number;
  timestamp: number;
}

export interface AlertConfig {
  minUpsideMultiple: number;      // Minimum upside (e.g., 5x)
  minBetAmount: number;           // Minimum bet size in USDC
  maxProbability: number;         // Max probability (e.g., 0.2 = 20%)
  newAccountWindowHours: number;  // How long account is considered "new"
  minFundingAmount: number;       // Minimum funding to track account
}

export interface TelegramAlert {
  chatId: string;
  message: string;
  bet: HighUpsideBet;
  sentAt: number;
}

// Polymarket API Response Types
export interface PolymarketAPIMarket {
  condition_id: string;
  question_id: string;
  tokens: Array<{
    token_id: string;
    outcome: string;
    price: string;
    winner: boolean;
  }>;
  rewards: {
    min_size: string;
    max_spread: string;
    event_start_date: string;
    event_end_date: string;
    in_game_multiplier: string;
    reward_epoch: number;
  };
  minimum_order_size: string;
  minimum_tick_size: string;
  description: string;
  category: string;
  end_date_iso: string;
  game_start_time: string;
  question: string;
  market_slug: string;
  active: boolean;
  closed: boolean;
  volume: string;
  liquidity: string;
}

export interface PolymarketAPITrade {
  id: string;
  taker_order_id: string;
  market: string;
  asset_id: string;
  side: string;
  size: string;
  fee_rate_bps: string;
  price: string;
  status: string;
  match_time: string;
  last_update: string;
  outcome: string;
  maker_address: string;
  trader_side: string;
  transaction_hash: string;
  bucket_index: number;
  owner: string;
}

export interface GammaMarketsResponse {
  data: PolymarketAPIMarket[];
  next_cursor?: string;
}

// Configuration
export interface BotConfig {
  telegram: {
    botToken: string;
    chatId: string;
  };
  polymarket: {
    apiBaseUrl: string;
    gammaApiUrl: string;
    subgraphUrl: string;
  };
  alerts: AlertConfig;
  monitoring: {
    pollIntervalSeconds: number;
    maxAccountsToTrack: number;
  };
}
