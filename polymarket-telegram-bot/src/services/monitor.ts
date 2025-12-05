import cron from 'node-cron';
import { accountTracker } from './account-tracker';
import { betDetector } from './bet-detector';
import { getTelegramBot, TelegramAlertBot } from './telegram-bot';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

export class PolymarketMonitor {
  private telegramBot: TelegramAlertBot;
  private isRunning: boolean = false;
  private scanTask: cron.ScheduledTask | null = null;
  private cleanupTask: cron.ScheduledTask | null = null;
  private consecutiveErrors: number = 0;
  private readonly MAX_CONSECUTIVE_ERRORS = 5;

  constructor() {
    this.telegramBot = getTelegramBot();
  }

  /**
   * Start the monitoring service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Monitor is already running');
      return;
    }

    logger.info('Starting Polymarket Monitor...');

    try {
      // Initialize account tracker
      await accountTracker.initialize();
      logger.info('Account tracker initialized');

      // Start Telegram bot
      await this.telegramBot.start();
      logger.info('Telegram bot started');

      // Calculate cron expression from poll interval
      const intervalSeconds = config.monitoring.pollIntervalSeconds;
      const cronExpression = this.getCronExpression(intervalSeconds);

      // Schedule main scanning task
      this.scanTask = cron.schedule(cronExpression, () => {
        this.runScanCycle();
      });
      logger.info(`Scan task scheduled with interval: ${intervalSeconds}s`);

      // Schedule cleanup task (every hour)
      this.cleanupTask = cron.schedule('0 * * * *', () => {
        this.runCleanup();
      });
      logger.info('Cleanup task scheduled (hourly)');

      this.isRunning = true;

      // Run initial scan
      logger.info('Running initial scan...');
      await this.runScanCycle();

      logger.info('Polymarket Monitor started successfully');
    } catch (error) {
      logger.error('Failed to start Polymarket Monitor:', error);
      throw error;
    }
  }

  /**
   * Stop the monitoring service
   */
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    logger.info('Stopping Polymarket Monitor...');

    if (this.scanTask) {
      this.scanTask.stop();
      this.scanTask = null;
    }

    if (this.cleanupTask) {
      this.cleanupTask.stop();
      this.cleanupTask = null;
    }

    await this.telegramBot.stop();

    this.isRunning = false;
    logger.info('Polymarket Monitor stopped');
  }

  /**
   * Run a single scan cycle
   */
  private async runScanCycle(): Promise<void> {
    logger.debug('Starting scan cycle...');

    try {
      // Step 1: Scan for newly funded accounts
      const newAccounts = await accountTracker.scanRecentTradesForNewAccounts();

      // Alert on new accounts
      for (const account of newAccounts) {
        try {
          await this.telegramBot.sendNewAccountAlert(account);
        } catch (error) {
          logger.error(`Failed to send new account alert for ${account.address}:`, error);
        }
      }

      if (newAccounts.length > 0) {
        logger.info(`Found ${newAccounts.length} new funded accounts`);
      }

      // Step 2: Scan for high-upside bets
      const highUpsideBets = await betDetector.scanForHighUpsideBets();

      // Send alerts for each high-upside bet
      for (const bet of highUpsideBets) {
        try {
          await this.telegramBot.sendHighUpsideBetAlert(bet);
          // Small delay to avoid rate limiting
          await this.sleep(500);
        } catch (error) {
          logger.error(`Failed to send bet alert:`, error);
        }
      }

      if (highUpsideBets.length > 0) {
        logger.info(`Found ${highUpsideBets.length} high-upside bets`);
      }

      // Reset error counter on success
      this.consecutiveErrors = 0;

      // Log stats
      const stats = betDetector.getStats();
      logger.debug(
        `Scan complete. Stats: ${stats.trackedAccounts} accounts, ` +
        `${stats.processedTrades} processed trades, ${stats.cachedMarkets} cached markets`
      );
    } catch (error) {
      this.consecutiveErrors++;
      logger.error(`Scan cycle failed (${this.consecutiveErrors}/${this.MAX_CONSECUTIVE_ERRORS}):`, error);

      if (this.consecutiveErrors >= this.MAX_CONSECUTIVE_ERRORS) {
        logger.error('Too many consecutive errors, sending alert...');
        try {
          await this.telegramBot.sendMessage(
            `⚠️ *Warning*: Polymarket Monitor has encountered ${this.consecutiveErrors} consecutive errors. ` +
            `Please check the logs.`
          );
        } catch (alertError) {
          logger.error('Failed to send error alert:', alertError);
        }
      }
    }
  }

  /**
   * Run cleanup tasks
   */
  private async runCleanup(): Promise<void> {
    logger.debug('Running cleanup...');

    try {
      // Clean up old accounts
      const removedAccounts = accountTracker.cleanupOldAccounts();

      // Clean up bet detector caches
      betDetector.cleanupProcessedTrades();
      betDetector.cleanupMarketCache();

      logger.debug(`Cleanup complete. Removed ${removedAccounts} old accounts`);
    } catch (error) {
      logger.error('Cleanup failed:', error);
    }
  }

  /**
   * Get cron expression for given interval in seconds
   */
  private getCronExpression(intervalSeconds: number): string {
    if (intervalSeconds < 60) {
      // For intervals less than a minute, use seconds
      return `*/${intervalSeconds} * * * * *`;
    } else {
      // For minute+ intervals, use minutes
      const minutes = Math.floor(intervalSeconds / 60);
      return `*/${minutes} * * * *`;
    }
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current monitoring status
   */
  getStatus(): {
    isRunning: boolean;
    trackedAccounts: number;
    consecutiveErrors: number;
  } {
    return {
      isRunning: this.isRunning,
      trackedAccounts: accountTracker.getTrackedAccounts().length,
      consecutiveErrors: this.consecutiveErrors,
    };
  }

  /**
   * Manually trigger a scan cycle (for testing)
   */
  async triggerScan(): Promise<void> {
    if (!this.isRunning) {
      throw new Error('Monitor is not running');
    }
    await this.runScanCycle();
  }
}

// Singleton instance
export const polymarketMonitor = new PolymarketMonitor();
