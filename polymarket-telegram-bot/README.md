# Polymarket Telegram Alert Bot

A Telegram bot that monitors Polymarket prediction markets for high-upside bets from newly funded accounts. Get alerts when "smart money" takes positions with significant potential returns.

## Features

- **New Account Detection**: Tracks newly funded Polymarket accounts
- **High-Upside Bet Alerts**: Detects bets with high potential returns (configurable threshold)
- **Smart Money Scoring**: Evaluates trades based on multiple factors
- **Real-time Monitoring**: Configurable polling interval for near real-time alerts
- **Telegram Commands**: `/status`, `/settings`, `/help` for bot interaction

## How It Works

1. **Account Tracking**: The bot monitors Polymarket for accounts that have recently received significant funding (configurable threshold)

2. **Trade Monitoring**: It watches trades from these accounts, looking for:
   - Low probability bets (e.g., < 20%)
   - High potential upside (e.g., > 5x)
   - Significant bet sizes (e.g., > $100)

3. **Alert Generation**: When a qualifying bet is detected, you receive a Telegram alert with:
   - Account details and funding info
   - Market question and current odds
   - Bet amount and potential payout
   - Upside multiple

## Setup

### 1. Create a Telegram Bot

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Send `/newbot` and follow the prompts
3. Save the bot token you receive

### 2. Get Your Chat ID

1. Message [@userinfobot](https://t.me/userinfobot) on Telegram
2. It will reply with your chat ID

### 3. Configure Environment

```bash
cd polymarket-telegram-bot
cp .env.example .env
```

Edit `.env` with your settings:

```env
TELEGRAM_BOT_TOKEN=your-bot-token
TELEGRAM_CHAT_ID=your-chat-id

# Optional: Use a private Polygon RPC for better reliability
POLYGON_RPC_URL=https://polygon-mainnet.g.alchemy.com/v2/your-key

# Customize alert thresholds
ALERT_MIN_UPSIDE=5           # Alert on 5x+ potential returns
ALERT_MIN_BET_AMOUNT=100     # Minimum $100 bet
ALERT_MAX_PROBABILITY=0.2    # Max 20% probability
```

### 4. Install & Run

```bash
# Install dependencies
npm install

# Development mode (with hot reload)
npm run dev

# Production build
npm run build
npm start
```

## Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `TELEGRAM_BOT_TOKEN` | Required | Telegram bot token from BotFather |
| `TELEGRAM_CHAT_ID` | Required | Chat ID to send alerts to |
| `POLYGON_RPC_URL` | `https://polygon-rpc.com` | Polygon RPC endpoint |
| `ALERT_MIN_UPSIDE` | `5` | Minimum upside multiple (5 = 5x) |
| `ALERT_MIN_BET_AMOUNT` | `100` | Minimum bet size in USDC |
| `ALERT_MAX_PROBABILITY` | `0.2` | Maximum probability (0.2 = 20%) |
| `ALERT_NEW_ACCOUNT_WINDOW_HOURS` | `72` | Hours to consider account "new" |
| `ALERT_MIN_FUNDING_AMOUNT` | `1000` | Minimum funding to track account |
| `POLL_INTERVAL_SECONDS` | `60` | How often to scan for new bets |
| `MAX_ACCOUNTS_TO_TRACK` | `500` | Maximum tracked accounts |
| `LOG_LEVEL` | `info` | Logging level (debug, info, warn, error) |

## Telegram Commands

Once the bot is running, you can interact with it:

- `/start` - Welcome message and overview
- `/status` - Check bot status and current settings
- `/settings` - View detailed configuration
- `/help` - Help information

## Alert Format

When a high-upside bet is detected, you'll receive an alert like:

```
🚨 HIGH UPSIDE BET DETECTED

Account: 0x1234...5678
🆕 Account Age: 12h 30m
💵 Initial Funding: $5,000

Market: Will Bitcoin reach $100k by end of 2024?

Bet Details:
• Side: BUY Yes
• Amount: $500 USDC
• Price: 15.0%
• Potential Payout: $3,333

📈 Upside: 6.7x

⏰ 12/5/2024, 2:30:00 PM
```

## Architecture

```
src/
├── index.ts                 # Application entry point
├── services/
│   ├── polymarket-api.ts    # Polymarket API client
│   ├── telegram-bot.ts      # Telegram bot service
│   ├── account-tracker.ts   # Tracks newly funded accounts
│   ├── bet-detector.ts      # Detects high-upside bets
│   └── monitor.ts           # Main monitoring scheduler
├── types/
│   └── index.ts             # TypeScript type definitions
└── utils/
    ├── config.ts            # Configuration management
    └── logger.ts            # Winston logger setup
```

## Tips for Better Results

1. **Adjust Thresholds**: Start with default settings, then tune based on alert frequency
2. **Use Private RPC**: For reliability, use a private Polygon RPC (Alchemy, Infura, etc.)
3. **Monitor Logs**: Check `logs/combined.log` for detailed activity
4. **Lower Polling Interval**: For time-sensitive markets, reduce `POLL_INTERVAL_SECONDS`

## Disclaimer

This bot is for informational purposes only. It does not constitute financial advice. Always do your own research before making any investment decisions. Prediction markets carry significant risk.

## License

MIT
