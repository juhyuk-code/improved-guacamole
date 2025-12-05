import { HighUpsideBet, TrackedAccount, PolymarketTrade, PolymarketMarket } from '../types';
import { polymarketAPI } from './polymarket-api';
import { accountTracker } from './account-tracker';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

export class BetDetector {
  // Cache of processed trade IDs to avoid duplicate alerts
  private processedTrades: Set<string> = new Set();

  // Cache of market data to reduce API calls
  private marketCache: Map<string, { market: PolymarketMarket; timestamp: number }> = new Map();
  private readonly MARKET_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Scan for high-upside bets from newly funded accounts
   */
  async scanForHighUpsideBets(): Promise<HighUpsideBet[]> {
    const highUpsideBets: HighUpsideBet[] = [];

    try {
      // Get all newly funded accounts we're tracking
      const trackedAccounts = accountTracker.getNewlyFundedAccounts();

      if (trackedAccounts.length === 0) {
        logger.debug('No newly funded accounts to monitor');
        return highUpsideBets;
      }

      logger.debug(`Scanning ${trackedAccounts.length} tracked accounts for high-upside bets`);

      // Get recent trades for each tracked account
      for (const account of trackedAccounts) {
        const trades = await polymarketAPI.getAccountTrades(account.address, 50);

        for (const trade of trades) {
          // Skip if we've already processed this trade
          if (this.processedTrades.has(trade.id)) {
            continue;
          }

          // Analyze the trade for high-upside potential
          const highUpsideBet = await this.analyzeTradeForUpside(trade, account);

          if (highUpsideBet) {
            highUpsideBets.push(highUpsideBet);
            this.processedTrades.add(trade.id);
            logger.info(
              `High-upside bet detected: ${account.address} bought ${trade.outcome} ` +
              `at ${(highUpsideBet.probability * 100).toFixed(1)}% (${highUpsideBet.upsideMultiple.toFixed(1)}x)`
            );
          } else {
            // Mark as processed even if it doesn't qualify
            this.processedTrades.add(trade.id);
          }
        }
      }

      // Also scan recent global trades for any interesting activity
      const globalHighUpsideBets = await this.scanGlobalTradesForHighUpside();
      highUpsideBets.push(...globalHighUpsideBets);

    } catch (error) {
      logger.error('Error scanning for high-upside bets:', error);
    }

    return highUpsideBets;
  }

  /**
   * Scan global recent trades for high-upside bets from accounts that meet funding criteria
   */
  private async scanGlobalTradesForHighUpside(): Promise<HighUpsideBet[]> {
    const highUpsideBets: HighUpsideBet[] = [];

    try {
      const recentTrades = await polymarketAPI.getRecentTrades(100);

      for (const trade of recentTrades) {
        // Skip already processed trades
        if (this.processedTrades.has(trade.id)) {
          continue;
        }

        // Quick check: is this a low-probability trade?
        const probability = parseFloat(trade.price);
        if (probability > config.alerts.maxProbability || trade.side !== 'BUY') {
          this.processedTrades.add(trade.id);
          continue;
        }

        // Get or create tracked account
        let account = accountTracker.getAccount(trade.taker || trade.maker);

        if (!account) {
          // This is a potentially interesting new account - check their history
          const address = trade.taker || trade.maker;
          if (!address) {
            this.processedTrades.add(trade.id);
            continue;
          }

          // Try to create a tracked account from their trades
          const accountTrades = await polymarketAPI.getAccountTrades(address, 50);

          // Calculate rough trading volume
          const totalVolume = accountTrades.reduce((sum, t) => {
            return sum + parseFloat(t.size) * parseFloat(t.price);
          }, 0);

          if (totalVolume < config.alerts.minFundingAmount) {
            this.processedTrades.add(trade.id);
            continue;
          }

          // Check if this is a new account
          const firstTradeTime = accountTrades.length > 0
            ? Math.min(...accountTrades.map(t => t.timestamp))
            : Date.now();

          const windowMs = config.alerts.newAccountWindowHours * 60 * 60 * 1000;
          if (Date.now() - firstTradeTime > windowMs) {
            // Not a new account
            this.processedTrades.add(trade.id);
            continue;
          }

          // Create temporary account object
          account = {
            address: address.toLowerCase(),
            firstSeenAt: firstTradeTime,
            initialFunding: totalVolume.toFixed(2),
            currentBalance: '0',
            lastActivityAt: accountTrades[0]?.timestamp || Date.now(),
            totalTrades: accountTrades.length,
            positions: [],
            isNewlyFunded: true,
          };
        }

        // Analyze this trade
        const highUpsideBet = await this.analyzeTradeForUpside(trade, account);

        if (highUpsideBet) {
          highUpsideBets.push(highUpsideBet);
        }

        this.processedTrades.add(trade.id);
      }
    } catch (error) {
      logger.error('Error scanning global trades:', error);
    }

    return highUpsideBets;
  }

  /**
   * Analyze a trade to determine if it qualifies as high-upside
   */
  private async analyzeTradeForUpside(
    trade: PolymarketTrade,
    account: TrackedAccount
  ): Promise<HighUpsideBet | null> {
    // Only interested in BUY trades (taking a position)
    if (trade.side !== 'BUY') {
      return null;
    }

    const probability = parseFloat(trade.price);
    const betAmount = parseFloat(trade.size) * probability;
    const potentialPayout = parseFloat(trade.size);
    const upsideMultiple = potentialPayout / betAmount;

    // Check against configured thresholds
    if (probability > config.alerts.maxProbability) {
      return null; // Probability too high
    }

    if (upsideMultiple < config.alerts.minUpsideMultiple) {
      return null; // Upside not high enough
    }

    if (betAmount < config.alerts.minBetAmount) {
      return null; // Bet too small
    }

    // Get market details
    const market = await this.getMarket(trade.marketId);
    if (!market) {
      logger.warn(`Could not fetch market details for ${trade.marketId}`);
      return null;
    }

    return {
      account,
      trade,
      market,
      upsideMultiple,
      potentialPayout: potentialPayout.toFixed(2),
      betAmount: betAmount.toFixed(2),
      probability,
      timestamp: trade.timestamp,
    };
  }

  /**
   * Get market data with caching
   */
  private async getMarket(marketId: string): Promise<PolymarketMarket | null> {
    const cached = this.marketCache.get(marketId);

    if (cached && Date.now() - cached.timestamp < this.MARKET_CACHE_TTL) {
      return cached.market;
    }

    const market = await polymarketAPI.getMarket(marketId);

    if (market) {
      this.marketCache.set(marketId, { market, timestamp: Date.now() });
    }

    return market;
  }

  /**
   * Calculate the "smart money score" for a bet
   * This considers factors like:
   * - How much the account funded
   * - Timing of funding relative to bet
   * - Size of bet relative to account size
   * - Concentration of position
   */
  calculateSmartMoneyScore(bet: HighUpsideBet): number {
    let score = 0;

    // Higher upside = higher score
    if (bet.upsideMultiple >= 10) score += 30;
    else if (bet.upsideMultiple >= 5) score += 20;
    else if (bet.upsideMultiple >= 3) score += 10;

    // Larger bet size = higher score
    const betAmount = parseFloat(bet.betAmount);
    if (betAmount >= 1000) score += 30;
    else if (betAmount >= 500) score += 20;
    else if (betAmount >= 100) score += 10;

    // Newer account = higher score (more likely informed money)
    const accountAge = Date.now() - bet.account.firstSeenAt;
    const hoursOld = accountAge / (1000 * 60 * 60);
    if (hoursOld <= 24) score += 20;
    else if (hoursOld <= 48) score += 15;
    else if (hoursOld <= 72) score += 10;

    // Well-funded account = higher score
    const funding = parseFloat(bet.account.initialFunding);
    if (funding >= 10000) score += 20;
    else if (funding >= 5000) score += 15;
    else if (funding >= 1000) score += 10;

    return Math.min(100, score);
  }

  /**
   * Get bets sorted by smart money score
   */
  async getHighestScoringBets(limit: number = 10): Promise<Array<HighUpsideBet & { score: number }>> {
    const bets = await this.scanForHighUpsideBets();

    return bets
      .map(bet => ({
        ...bet,
        score: this.calculateSmartMoneyScore(bet),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /**
   * Clear old processed trades from memory
   */
  cleanupProcessedTrades(maxAge: number = 24 * 60 * 60 * 1000): void {
    // We can't easily track age of processed trades with a Set
    // For now, just clear if it gets too large
    if (this.processedTrades.size > 10000) {
      this.processedTrades.clear();
      logger.info('Cleared processed trades cache');
    }
  }

  /**
   * Clear market cache
   */
  cleanupMarketCache(): void {
    const now = Date.now();
    for (const [marketId, cached] of this.marketCache) {
      if (now - cached.timestamp > this.MARKET_CACHE_TTL) {
        this.marketCache.delete(marketId);
      }
    }
  }

  /**
   * Get statistics about detector state
   */
  getStats(): {
    processedTrades: number;
    cachedMarkets: number;
    trackedAccounts: number;
  } {
    return {
      processedTrades: this.processedTrades.size,
      cachedMarkets: this.marketCache.size,
      trackedAccounts: accountTracker.getTrackedAccounts().length,
    };
  }
}

// Singleton instance
export const betDetector = new BetDetector();
