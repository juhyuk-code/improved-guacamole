import { polymarketMonitor } from './services/monitor';
import { validateConfig, config } from './utils/config';
import { logger } from './utils/logger';

// Handle graceful shutdown
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`Received ${signal}, shutting down gracefully...`);

  try {
    await polymarketMonitor.stop();
    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

// Register shutdown handlers
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  shutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection at:', promise, 'reason:', reason);
});

async function main(): Promise<void> {
  logger.info('='.repeat(50));
  logger.info('Polymarket Telegram Alert Bot');
  logger.info('='.repeat(50));

  try {
    // Validate configuration
    logger.info('Validating configuration...');
    validateConfig();
    logger.info('Configuration valid');

    // Log configuration summary
    logger.info('Configuration:');
    logger.info(`  - Min Upside Multiple: ${config.alerts.minUpsideMultiple}x`);
    logger.info(`  - Min Bet Amount: $${config.alerts.minBetAmount}`);
    logger.info(`  - Max Probability: ${config.alerts.maxProbability * 100}%`);
    logger.info(`  - New Account Window: ${config.alerts.newAccountWindowHours} hours`);
    logger.info(`  - Min Funding Amount: $${config.alerts.minFundingAmount}`);
    logger.info(`  - Poll Interval: ${config.monitoring.pollIntervalSeconds} seconds`);

    // Start the monitor
    logger.info('Starting monitor...');
    await polymarketMonitor.start();

    logger.info('='.repeat(50));
    logger.info('Bot is now running. Press Ctrl+C to stop.');
    logger.info('='.repeat(50));

  } catch (error) {
    logger.error('Failed to start bot:', error);
    process.exit(1);
  }
}

// Run the application
main();
