import dotenv from 'dotenv';
import { BotConfig, AlertConfig } from '../types';

// Load environment variables
dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getEnv(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

function getEnvNumber(name: string, defaultValue: number): number {
  const value = process.env[name];
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
}

// Alert configuration with sensible defaults
const alertConfig: AlertConfig = {
  // Minimum upside multiple to trigger alert (e.g., 5x = buying at 20% or less)
  minUpsideMultiple: getEnvNumber('ALERT_MIN_UPSIDE', 5),

  // Minimum bet size in USDC to trigger alert
  minBetAmount: getEnvNumber('ALERT_MIN_BET_AMOUNT', 100),

  // Maximum probability to consider "high upside" (0.2 = 20%)
  maxProbability: getEnvNumber('ALERT_MAX_PROBABILITY', 0.2),

  // How many hours an account is considered "newly funded"
  newAccountWindowHours: getEnvNumber('ALERT_NEW_ACCOUNT_WINDOW_HOURS', 72),

  // Minimum funding amount to track an account (in USDC)
  minFundingAmount: getEnvNumber('ALERT_MIN_FUNDING_AMOUNT', 1000),
};

// Build configuration object
export const config: BotConfig = {
  telegram: {
    botToken: requireEnv('TELEGRAM_BOT_TOKEN'),
    chatId: requireEnv('TELEGRAM_CHAT_ID'),
  },
  polymarket: {
    apiBaseUrl: getEnv('POLYMARKET_API_URL', 'https://clob.polymarket.com'),
    gammaApiUrl: getEnv('POLYMARKET_GAMMA_API_URL', 'https://gamma-api.polymarket.com'),
    subgraphUrl: getEnv('POLYMARKET_SUBGRAPH_URL', 'https://api.thegraph.com/subgraphs/name/polymarket/matic-markets'),
  },
  alerts: alertConfig,
  monitoring: {
    // How often to poll for new data (in seconds)
    pollIntervalSeconds: getEnvNumber('POLL_INTERVAL_SECONDS', 60),

    // Maximum number of accounts to track simultaneously
    maxAccountsToTrack: getEnvNumber('MAX_ACCOUNTS_TO_TRACK', 500),
  },
};

// Validate configuration on load
export function validateConfig(): void {
  const errors: string[] = [];

  if (!config.telegram.botToken) {
    errors.push('TELEGRAM_BOT_TOKEN is required');
  }

  if (!config.telegram.chatId) {
    errors.push('TELEGRAM_CHAT_ID is required');
  }

  if (config.alerts.minUpsideMultiple < 1) {
    errors.push('ALERT_MIN_UPSIDE must be at least 1');
  }

  if (config.alerts.maxProbability <= 0 || config.alerts.maxProbability > 1) {
    errors.push('ALERT_MAX_PROBABILITY must be between 0 and 1');
  }

  if (config.monitoring.pollIntervalSeconds < 10) {
    errors.push('POLL_INTERVAL_SECONDS must be at least 10');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration errors:\n${errors.join('\n')}`);
  }
}
