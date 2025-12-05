import axios, { AxiosInstance } from 'axios';
import {
  PolymarketMarket,
  PolymarketTrade,
  PolymarketAPIMarket,
  PolymarketPosition
} from '../types';
import { logger } from '../utils/logger';

export class PolymarketAPI {
  private clobClient: AxiosInstance;
  private gammaClient: AxiosInstance;

  // Polymarket API endpoints
  private static readonly CLOB_API_URL = 'https://clob.polymarket.com';
  private static readonly GAMMA_API_URL = 'https://gamma-api.polymarket.com';

  constructor() {
    this.clobClient = axios.create({
      baseURL: PolymarketAPI.CLOB_API_URL,
      timeout: 30000,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });

    this.gammaClient = axios.create({
      baseURL: PolymarketAPI.GAMMA_API_URL,
      timeout: 30000,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Fetch all active markets from Polymarket
   */
  async getMarkets(limit: number = 100, offset: number = 0): Promise<PolymarketMarket[]> {
    try {
      const response = await this.gammaClient.get('/markets', {
        params: {
          limit,
          offset,
          active: true,
          closed: false,
        },
      });

      return response.data.map((market: PolymarketAPIMarket) => this.transformMarket(market));
    } catch (error) {
      logger.error('Failed to fetch markets:', error);
      throw error;
    }
  }

  /**
   * Fetch a specific market by condition ID
   */
  async getMarket(conditionId: string): Promise<PolymarketMarket | null> {
    try {
      const response = await this.gammaClient.get(`/markets/${conditionId}`);
      return this.transformMarket(response.data);
    } catch (error) {
      logger.error(`Failed to fetch market ${conditionId}:`, error);
      return null;
    }
  }

  /**
   * Fetch recent trades across all markets
   */
  async getRecentTrades(limit: number = 100): Promise<PolymarketTrade[]> {
    try {
      const response = await this.clobClient.get('/trades', {
        params: {
          limit,
        },
      });

      return response.data.map((trade: any) => this.transformTrade(trade));
    } catch (error) {
      logger.error('Failed to fetch recent trades:', error);
      throw error;
    }
  }

  /**
   * Fetch trades for a specific market
   */
  async getMarketTrades(conditionId: string, limit: number = 100): Promise<PolymarketTrade[]> {
    try {
      const response = await this.clobClient.get('/trades', {
        params: {
          market: conditionId,
          limit,
        },
      });

      return response.data.map((trade: any) => this.transformTrade(trade));
    } catch (error) {
      logger.error(`Failed to fetch trades for market ${conditionId}:`, error);
      throw error;
    }
  }

  /**
   * Fetch trades for a specific account/address
   */
  async getAccountTrades(address: string, limit: number = 100): Promise<PolymarketTrade[]> {
    try {
      // Use CLOB API to get trades by maker address
      const response = await this.clobClient.get('/trades', {
        params: {
          maker_address: address.toLowerCase(),
          limit,
        },
      });

      const makerTrades = response.data.map((trade: any) => this.transformTrade(trade));

      // Also check taker trades
      const takerResponse = await this.clobClient.get('/trades', {
        params: {
          taker: address.toLowerCase(),
          limit,
        },
      });

      const takerTrades = takerResponse.data.map((trade: any) => this.transformTrade(trade));

      // Combine and deduplicate
      const allTrades = [...makerTrades, ...takerTrades];
      const uniqueTrades = allTrades.filter((trade, index, self) =>
        index === self.findIndex(t => t.id === trade.id)
      );

      return uniqueTrades.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      logger.error(`Failed to fetch trades for account ${address}:`, error);
      throw error;
    }
  }

  /**
   * Fetch positions for a specific account
   */
  async getAccountPositions(address: string): Promise<PolymarketPosition[]> {
    try {
      // Query the CLOB API for positions
      const response = await this.clobClient.get('/positions', {
        params: {
          user: address.toLowerCase(),
        },
      });

      return response.data.map((position: any) => ({
        marketId: position.market || position.condition_id,
        outcome: position.outcome,
        size: position.size,
        avgPrice: position.avg_price || position.avgPrice || '0',
        currentPrice: position.current_price || position.price || '0',
        potentialPayout: this.calculatePotentialPayout(position.size, position.avg_price || '0'),
        upsideMultiple: this.calculateUpsideMultiple(position.avg_price || '0'),
      }));
    } catch (error) {
      logger.error(`Failed to fetch positions for account ${address}:`, error);
      return [];
    }
  }

  /**
   * Get market price/book for a specific token
   */
  async getMarketPrice(tokenId: string): Promise<{ bid: string; ask: string; mid: string } | null> {
    try {
      const response = await this.clobClient.get(`/price`, {
        params: {
          token_id: tokenId,
        },
      });

      return {
        bid: response.data.bid || '0',
        ask: response.data.ask || '0',
        mid: response.data.mid || response.data.price || '0',
      };
    } catch (error) {
      logger.error(`Failed to fetch price for token ${tokenId}:`, error);
      return null;
    }
  }

  /**
   * Get order book for a specific token
   */
  async getOrderBook(tokenId: string): Promise<{ bids: any[]; asks: any[] } | null> {
    try {
      const response = await this.clobClient.get('/book', {
        params: {
          token_id: tokenId,
        },
      });

      return {
        bids: response.data.bids || [],
        asks: response.data.asks || [],
      };
    } catch (error) {
      logger.error(`Failed to fetch order book for token ${tokenId}:`, error);
      return null;
    }
  }

  /**
   * Search markets by query
   */
  async searchMarkets(query: string, limit: number = 20): Promise<PolymarketMarket[]> {
    try {
      const response = await this.gammaClient.get('/markets', {
        params: {
          _q: query,
          limit,
          active: true,
        },
      });

      return response.data.map((market: PolymarketAPIMarket) => this.transformMarket(market));
    } catch (error) {
      logger.error(`Failed to search markets for "${query}":`, error);
      throw error;
    }
  }

  /**
   * Get markets by category
   */
  async getMarketsByCategory(category: string, limit: number = 50): Promise<PolymarketMarket[]> {
    try {
      const response = await this.gammaClient.get('/markets', {
        params: {
          category,
          limit,
          active: true,
          closed: false,
        },
      });

      return response.data.map((market: PolymarketAPIMarket) => this.transformMarket(market));
    } catch (error) {
      logger.error(`Failed to fetch markets for category "${category}":`, error);
      throw error;
    }
  }

  /**
   * Get high volume markets (potential whale activity)
   */
  async getHighVolumeMarkets(minVolume: number = 100000, limit: number = 50): Promise<PolymarketMarket[]> {
    try {
      const markets = await this.getMarkets(200);

      return markets
        .filter(market => parseFloat(market.volume) >= minVolume)
        .sort((a, b) => parseFloat(b.volume) - parseFloat(a.volume))
        .slice(0, limit);
    } catch (error) {
      logger.error('Failed to fetch high volume markets:', error);
      throw error;
    }
  }

  /**
   * Transform API market response to internal format
   */
  private transformMarket(apiMarket: PolymarketAPIMarket): PolymarketMarket {
    const outcomes = apiMarket.tokens?.map(t => t.outcome) || ['Yes', 'No'];
    const outcomePrices = apiMarket.tokens?.map(t => t.price) || ['0.5', '0.5'];

    return {
      id: apiMarket.condition_id,
      question: apiMarket.question,
      description: apiMarket.description || '',
      outcomes,
      outcomePrices,
      volume: apiMarket.volume || '0',
      liquidity: apiMarket.liquidity || '0',
      endDate: apiMarket.end_date_iso,
      active: apiMarket.active,
      closed: apiMarket.closed,
      conditionId: apiMarket.condition_id,
      slug: apiMarket.market_slug,
    };
  }

  /**
   * Transform API trade response to internal format
   */
  private transformTrade(apiTrade: any): PolymarketTrade {
    return {
      id: apiTrade.id,
      marketId: apiTrade.market || apiTrade.condition_id,
      maker: apiTrade.maker_address || apiTrade.maker,
      taker: apiTrade.owner || apiTrade.taker,
      side: apiTrade.side?.toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
      outcome: apiTrade.outcome || 'Unknown',
      price: apiTrade.price,
      size: apiTrade.size,
      timestamp: new Date(apiTrade.match_time || apiTrade.timestamp).getTime(),
      transactionHash: apiTrade.transaction_hash || '',
    };
  }

  /**
   * Calculate potential payout based on position size and entry price
   */
  private calculatePotentialPayout(size: string, avgPrice: string): string {
    const sizeNum = parseFloat(size);
    const priceNum = parseFloat(avgPrice);

    if (priceNum === 0) return '0';

    // If the position wins, payout is the size (since each share pays $1)
    return sizeNum.toFixed(2);
  }

  /**
   * Calculate upside multiple based on entry price
   */
  private calculateUpsideMultiple(avgPrice: string): number {
    const priceNum = parseFloat(avgPrice);

    if (priceNum === 0 || priceNum >= 1) return 0;

    // Upside = 1 / price (e.g., buying at 0.10 = 10x potential)
    return 1 / priceNum;
  }
}

export const polymarketAPI = new PolymarketAPI();
