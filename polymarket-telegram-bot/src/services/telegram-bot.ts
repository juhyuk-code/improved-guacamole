import TelegramBot from 'node-telegram-bot-api';
import { HighUpsideBet, TrackedAccount, PolymarketMarket } from '../types';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

export class TelegramAlertBot {
  private bot: TelegramBot;
  private chatId: string;
  private isRunning: boolean = false;

  constructor(botToken: string, chatId: string) {
    this.bot = new TelegramBot(botToken, { polling: false });
    this.chatId = chatId;
  }

  /**
   * Start the bot with command handling
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Telegram bot is already running');
      return;
    }

    try {
      // Start polling for commands
      await this.bot.startPolling();
      this.isRunning = true;

      // Set up command handlers
      this.setupCommandHandlers();

      const botInfo = await this.bot.getMe();
      logger.info(`Telegram bot started: @${botInfo.username}`);

      // Send startup message
      await this.sendMessage('🚀 Polymarket Alert Bot is now online and monitoring for high-upside bets!');
    } catch (error) {
      logger.error('Failed to start Telegram bot:', error);
      throw error;
    }
  }

  /**
   * Stop the bot
   */
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    await this.bot.stopPolling();
    this.isRunning = false;
    logger.info('Telegram bot stopped');
  }

  /**
   * Set up command handlers for user interaction
   */
  private setupCommandHandlers(): void {
    // /start command
    this.bot.onText(/\/start/, async (msg) => {
      const welcomeMessage = `
🎯 *Polymarket Alert Bot*

I monitor Polymarket for high-upside bets from newly funded accounts.

*Commands:*
/status - Check bot status
/settings - View current alert settings
/help - Show this help message

*Alerts include:*
• Account address & funding info
• Market details & current odds
• Bet size & potential payout
• Upside multiple (e.g., 10x)
      `;
      await this.bot.sendMessage(msg.chat.id, welcomeMessage, { parse_mode: 'Markdown' });
    });

    // /status command
    this.bot.onText(/\/status/, async (msg) => {
      const statusMessage = `
✅ *Bot Status: Online*

Monitoring: Active
Alert Settings:
• Min Upside: ${config.alerts.minUpsideMultiple}x
• Min Bet: $${config.alerts.minBetAmount}
• Max Probability: ${config.alerts.maxProbability * 100}%
• New Account Window: ${config.alerts.newAccountWindowHours}h
      `;
      await this.bot.sendMessage(msg.chat.id, statusMessage, { parse_mode: 'Markdown' });
    });

    // /settings command
    this.bot.onText(/\/settings/, async (msg) => {
      const settingsMessage = `
⚙️ *Current Settings*

*Alert Thresholds:*
• Minimum Upside Multiple: ${config.alerts.minUpsideMultiple}x
• Minimum Bet Amount: $${config.alerts.minBetAmount} USDC
• Maximum Probability: ${config.alerts.maxProbability * 100}%

*Account Tracking:*
• New Account Window: ${config.alerts.newAccountWindowHours} hours
• Min Funding Amount: $${config.alerts.minFundingAmount} USDC

*Monitoring:*
• Poll Interval: ${config.monitoring.pollIntervalSeconds}s
• Max Tracked Accounts: ${config.monitoring.maxAccountsToTrack}
      `;
      await this.bot.sendMessage(msg.chat.id, settingsMessage, { parse_mode: 'Markdown' });
    });

    // /help command
    this.bot.onText(/\/help/, async (msg) => {
      const helpMessage = `
📚 *Help*

This bot monitors Polymarket for potentially profitable opportunities by tracking:

1. *Newly Funded Accounts* - Accounts that recently received significant funding
2. *High Upside Bets* - Low probability bets with high potential returns

*How it works:*
• Scans for new account funding events
• Monitors trades from these accounts
• Alerts you when they place bets with high upside

*Understanding Alerts:*
• 🆕 = New account (funded within tracking window)
• 💰 = Large bet amount
• 📈 = High upside multiple

*Commands:*
/start - Welcome message
/status - Current bot status
/settings - View configuration
/help - This message
      `;
      await this.bot.sendMessage(msg.chat.id, helpMessage, { parse_mode: 'Markdown' });
    });
  }

  /**
   * Send a high-upside bet alert
   */
  async sendHighUpsideBetAlert(bet: HighUpsideBet): Promise<void> {
    const message = this.formatHighUpsideBetAlert(bet);

    try {
      await this.bot.sendMessage(this.chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });
      logger.info(`Alert sent for bet: ${bet.trade.id}`);
    } catch (error) {
      logger.error('Failed to send alert:', error);
      throw error;
    }
  }

  /**
   * Send a new account funding alert
   */
  async sendNewAccountAlert(account: TrackedAccount): Promise<void> {
    const message = this.formatNewAccountAlert(account);

    try {
      await this.bot.sendMessage(this.chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });
      logger.info(`New account alert sent: ${account.address}`);
    } catch (error) {
      logger.error('Failed to send new account alert:', error);
      throw error;
    }
  }

  /**
   * Send a generic message
   */
  async sendMessage(message: string): Promise<void> {
    try {
      await this.bot.sendMessage(this.chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });
    } catch (error) {
      logger.error('Failed to send message:', error);
      throw error;
    }
  }

  /**
   * Format a high-upside bet alert message
   */
  private formatHighUpsideBetAlert(bet: HighUpsideBet): string {
    const timestamp = new Date(bet.timestamp).toLocaleString();
    const accountAge = this.formatAccountAge(bet.account.firstSeenAt);
    const shortenedAddress = this.shortenAddress(bet.account.address);
    const polygonScanUrl = `https://polygonscan.com/address/${bet.account.address}`;
    const polymarketUrl = `https://polymarket.com/event/${bet.market.slug}`;

    return `
🚨 *HIGH UPSIDE BET DETECTED*

*Account:* [${shortenedAddress}](${polygonScanUrl})
🆕 Account Age: ${accountAge}
💵 Initial Funding: $${parseFloat(bet.account.initialFunding).toLocaleString()}

*Market:* [${this.escapeMarkdown(bet.market.question)}](${polymarketUrl})

*Bet Details:*
• Side: ${bet.trade.side} ${bet.trade.outcome}
• Amount: $${parseFloat(bet.betAmount).toLocaleString()} USDC
• Price: ${(bet.probability * 100).toFixed(1)}%
• Potential Payout: $${parseFloat(bet.potentialPayout).toLocaleString()}

📈 *Upside: ${bet.upsideMultiple.toFixed(1)}x*

⏰ ${timestamp}
    `.trim();
  }

  /**
   * Format a new account alert message
   */
  private formatNewAccountAlert(account: TrackedAccount): string {
    const timestamp = new Date(account.firstSeenAt).toLocaleString();
    const shortenedAddress = this.shortenAddress(account.address);
    const polygonScanUrl = `https://polygonscan.com/address/${account.address}`;

    return `
🆕 *NEW FUNDED ACCOUNT DETECTED*

*Address:* [${shortenedAddress}](${polygonScanUrl})
💰 Funding Amount: $${parseFloat(account.initialFunding).toLocaleString()}
${account.fundingSource ? `📥 Source: ${account.fundingSource}` : ''}

Now tracking this account for high-upside bets...

⏰ ${timestamp}
    `.trim();
  }

  /**
   * Format account age in human-readable format
   */
  private formatAccountAge(firstSeenAt: number): string {
    const now = Date.now();
    const ageMs = now - firstSeenAt;
    const hours = Math.floor(ageMs / (1000 * 60 * 60));
    const minutes = Math.floor((ageMs % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }

    return `${minutes}m`;
  }

  /**
   * Shorten an Ethereum address for display
   */
  private shortenAddress(address: string): string {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  /**
   * Escape special Markdown characters
   */
  private escapeMarkdown(text: string): string {
    return text.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
  }
}

// Singleton instance
let telegramBot: TelegramAlertBot | null = null;

export function getTelegramBot(): TelegramAlertBot {
  if (!telegramBot) {
    telegramBot = new TelegramAlertBot(
      config.telegram.botToken,
      config.telegram.chatId
    );
  }
  return telegramBot;
}
