import { ethers } from 'ethers';
import { TrackedAccount, PolymarketTrade } from '../types';
import { polymarketAPI } from './polymarket-api';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

// USDC contract on Polygon
const USDC_ADDRESS = '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174';
const USDC_DECIMALS = 6;

// Polymarket CTF Exchange contract (where trading happens)
const CTF_EXCHANGE_ADDRESS = '0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E';

// ERC20 Transfer event signature
const TRANSFER_EVENT_SIGNATURE = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export class AccountTracker {
  private trackedAccounts: Map<string, TrackedAccount> = new Map();
  private provider: ethers.JsonRpcProvider;
  private usdcContract: ethers.Contract;
  private lastProcessedBlock: number = 0;
  private knownAddresses: Set<string> = new Set();

  // ERC20 ABI for balance checking
  private static readonly ERC20_ABI = [
    'function balanceOf(address owner) view returns (uint256)',
    'event Transfer(address indexed from, address indexed to, uint256 value)',
  ];

  constructor() {
    // Use a public Polygon RPC endpoint
    const rpcUrl = process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com';
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    this.usdcContract = new ethers.Contract(USDC_ADDRESS, AccountTracker.ERC20_ABI, this.provider);
  }

  /**
   * Initialize the tracker by getting the current block number
   */
  async initialize(): Promise<void> {
    try {
      this.lastProcessedBlock = await this.provider.getBlockNumber();
      logger.info(`Account tracker initialized at block ${this.lastProcessedBlock}`);
    } catch (error) {
      logger.error('Failed to initialize account tracker:', error);
      throw error;
    }
  }

  /**
   * Scan for newly funded accounts by monitoring USDC transfers
   */
  async scanForNewlyFundedAccounts(): Promise<TrackedAccount[]> {
    const newAccounts: TrackedAccount[] = [];

    try {
      const currentBlock = await this.provider.getBlockNumber();

      // Only look back a reasonable number of blocks (roughly 1 hour on Polygon)
      const fromBlock = Math.max(this.lastProcessedBlock + 1, currentBlock - 1800);

      if (fromBlock >= currentBlock) {
        return newAccounts;
      }

      logger.debug(`Scanning blocks ${fromBlock} to ${currentBlock} for USDC transfers`);

      // Get USDC transfer logs to the CTF Exchange (deposits for trading)
      const filter = {
        address: USDC_ADDRESS,
        topics: [
          TRANSFER_EVENT_SIGNATURE,
          null, // from any address
          ethers.zeroPadValue(CTF_EXCHANGE_ADDRESS, 32), // to CTF Exchange
        ],
        fromBlock,
        toBlock: currentBlock,
      };

      const logs = await this.provider.getLogs(filter);

      for (const log of logs) {
        const decoded = this.decodeTransferLog(log);
        if (!decoded) continue;

        const { from, amount } = decoded;
        const amountUSDC = parseFloat(ethers.formatUnits(amount, USDC_DECIMALS));

        // Check if this is a significant funding event
        if (amountUSDC >= config.alerts.minFundingAmount) {
          // Check if this is a new account we haven't seen before
          if (!this.knownAddresses.has(from.toLowerCase())) {
            const account = await this.createTrackedAccount(from, amountUSDC.toString());
            if (account && account.isNewlyFunded) {
              newAccounts.push(account);
              this.trackedAccounts.set(from.toLowerCase(), account);
              logger.info(`New funded account detected: ${from} with $${amountUSDC}`);
            }
          } else {
            // Update existing account's funding
            const existingAccount = this.trackedAccounts.get(from.toLowerCase());
            if (existingAccount) {
              existingAccount.currentBalance = (
                parseFloat(existingAccount.currentBalance) + amountUSDC
              ).toString();
              existingAccount.lastActivityAt = Date.now();
            }
          }

          this.knownAddresses.add(from.toLowerCase());
        }
      }

      this.lastProcessedBlock = currentBlock;
    } catch (error) {
      logger.error('Error scanning for newly funded accounts:', error);
    }

    return newAccounts;
  }

  /**
   * Alternative method: Scan recent trades to find new active traders
   */
  async scanRecentTradesForNewAccounts(): Promise<TrackedAccount[]> {
    const newAccounts: TrackedAccount[] = [];

    try {
      const recentTrades = await polymarketAPI.getRecentTrades(200);

      for (const trade of recentTrades) {
        // Check both maker and taker addresses
        const addresses = [trade.maker, trade.taker].filter(Boolean);

        for (const address of addresses) {
          if (!address || this.knownAddresses.has(address.toLowerCase())) {
            continue;
          }

          // This is a new address we haven't seen
          const account = await this.createTrackedAccountFromTrades(address);

          if (account && account.isNewlyFunded) {
            newAccounts.push(account);
            this.trackedAccounts.set(address.toLowerCase(), account);
            logger.info(`New trading account detected: ${address}`);
          }

          this.knownAddresses.add(address.toLowerCase());
        }
      }
    } catch (error) {
      logger.error('Error scanning recent trades for new accounts:', error);
    }

    return newAccounts;
  }

  /**
   * Create a tracked account from an address
   */
  private async createTrackedAccount(
    address: string,
    initialFunding: string
  ): Promise<TrackedAccount | null> {
    try {
      // Get current USDC balance
      const balance = await this.getUSDCBalance(address);

      // Get recent trades
      const trades = await polymarketAPI.getAccountTrades(address, 50);
      const positions = await polymarketAPI.getAccountPositions(address);

      // Determine if account is "new" based on trade history
      const firstTradeTime = trades.length > 0
        ? Math.min(...trades.map(t => t.timestamp))
        : Date.now();

      const isNewlyFunded = this.isAccountNewlyFunded(firstTradeTime);

      return {
        address: address.toLowerCase(),
        firstSeenAt: firstTradeTime,
        initialFunding,
        currentBalance: balance,
        lastActivityAt: trades.length > 0 ? trades[0].timestamp : Date.now(),
        totalTrades: trades.length,
        positions,
        isNewlyFunded,
      };
    } catch (error) {
      logger.error(`Failed to create tracked account for ${address}:`, error);
      return null;
    }
  }

  /**
   * Create tracked account by analyzing their trade history
   */
  private async createTrackedAccountFromTrades(address: string): Promise<TrackedAccount | null> {
    try {
      const trades = await polymarketAPI.getAccountTrades(address, 100);

      if (trades.length === 0) {
        return null;
      }

      // Calculate total traded volume as a proxy for funding
      const totalVolume = trades.reduce((sum, trade) => {
        return sum + parseFloat(trade.size) * parseFloat(trade.price);
      }, 0);

      // Skip if volume is too low
      if (totalVolume < config.alerts.minFundingAmount) {
        return null;
      }

      const positions = await polymarketAPI.getAccountPositions(address);
      const balance = await this.getUSDCBalance(address);

      const firstTradeTime = Math.min(...trades.map(t => t.timestamp));
      const isNewlyFunded = this.isAccountNewlyFunded(firstTradeTime);

      return {
        address: address.toLowerCase(),
        firstSeenAt: firstTradeTime,
        initialFunding: totalVolume.toFixed(2),
        currentBalance: balance,
        lastActivityAt: trades[0].timestamp,
        totalTrades: trades.length,
        positions,
        isNewlyFunded,
      };
    } catch (error) {
      logger.error(`Failed to create tracked account from trades for ${address}:`, error);
      return null;
    }
  }

  /**
   * Get USDC balance for an address
   */
  private async getUSDCBalance(address: string): Promise<string> {
    try {
      const balance = await this.usdcContract.balanceOf(address);
      return ethers.formatUnits(balance, USDC_DECIMALS);
    } catch (error) {
      logger.error(`Failed to get USDC balance for ${address}:`, error);
      return '0';
    }
  }

  /**
   * Check if an account is considered "newly funded" based on time window
   */
  private isAccountNewlyFunded(firstSeenAt: number): boolean {
    const windowMs = config.alerts.newAccountWindowHours * 60 * 60 * 1000;
    return Date.now() - firstSeenAt < windowMs;
  }

  /**
   * Decode a USDC Transfer log
   */
  private decodeTransferLog(log: ethers.Log): { from: string; to: string; amount: bigint } | null {
    try {
      if (log.topics.length < 3) return null;

      const from = ethers.getAddress('0x' + log.topics[1].slice(26));
      const to = ethers.getAddress('0x' + log.topics[2].slice(26));
      const amount = BigInt(log.data);

      return { from, to, amount };
    } catch (error) {
      return null;
    }
  }

  /**
   * Get all currently tracked accounts
   */
  getTrackedAccounts(): TrackedAccount[] {
    return Array.from(this.trackedAccounts.values());
  }

  /**
   * Get newly funded accounts (within time window)
   */
  getNewlyFundedAccounts(): TrackedAccount[] {
    return this.getTrackedAccounts().filter(account => account.isNewlyFunded);
  }

  /**
   * Get a specific tracked account
   */
  getAccount(address: string): TrackedAccount | undefined {
    return this.trackedAccounts.get(address.toLowerCase());
  }

  /**
   * Update an account's data
   */
  async refreshAccount(address: string): Promise<TrackedAccount | null> {
    const existing = this.trackedAccounts.get(address.toLowerCase());
    if (!existing) return null;

    try {
      const trades = await polymarketAPI.getAccountTrades(address, 50);
      const positions = await polymarketAPI.getAccountPositions(address);
      const balance = await this.getUSDCBalance(address);

      existing.currentBalance = balance;
      existing.totalTrades = trades.length;
      existing.positions = positions;
      existing.lastActivityAt = trades.length > 0 ? trades[0].timestamp : existing.lastActivityAt;
      existing.isNewlyFunded = this.isAccountNewlyFunded(existing.firstSeenAt);

      return existing;
    } catch (error) {
      logger.error(`Failed to refresh account ${address}:`, error);
      return existing;
    }
  }

  /**
   * Clean up old accounts that are no longer "newly funded"
   */
  cleanupOldAccounts(): number {
    const accountsToRemove: string[] = [];

    for (const [address, account] of this.trackedAccounts) {
      if (!this.isAccountNewlyFunded(account.firstSeenAt)) {
        accountsToRemove.push(address);
      }
    }

    // Keep known addresses to avoid re-alerting
    for (const address of accountsToRemove) {
      this.trackedAccounts.delete(address);
    }

    if (accountsToRemove.length > 0) {
      logger.info(`Cleaned up ${accountsToRemove.length} old accounts`);
    }

    return accountsToRemove.length;
  }

  /**
   * Get recent trades for all tracked accounts
   */
  async getRecentTradesForTrackedAccounts(): Promise<Map<string, PolymarketTrade[]>> {
    const tradesByAccount = new Map<string, PolymarketTrade[]>();

    for (const account of this.getNewlyFundedAccounts()) {
      try {
        const trades = await polymarketAPI.getAccountTrades(account.address, 20);
        tradesByAccount.set(account.address, trades);
      } catch (error) {
        logger.error(`Failed to get trades for ${account.address}:`, error);
      }
    }

    return tradesByAccount;
  }
}

// Singleton instance
export const accountTracker = new AccountTracker();
