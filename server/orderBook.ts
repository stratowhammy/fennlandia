export interface OrderBookAssetConfig {
  symbol: string;
  pair: string;
  pricePrecision: number;
  qtyPrecision: number;
  baseOrderQty: number;
}

export interface BookOrder {
  orderId: number;
  clientOrderId: string;
  symbol: string;
  pair: string;
  ownerId: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET';
  timeInForce: 'GTC' | 'IOC';
  price: number;
  quantity: number;
  filledQuantity: number;
  remaining: number;
  status: 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED';
  createdAt: number;
  updatedAt: number;
}

export interface BookTrade {
  tradeId: number;
  symbol: string;
  pair: string;
  price: number;
  quantity: number;
  quoteQuantity: number;
  buyerId: string;
  sellerId: string;
  makerOrderId: number;
  takerOrderId: number;
  makerOwnerId: string;
  takerOwnerId: string;
  isMakerBuyer: boolean;
  timestamp: number;
}

export function stepDecimals(step = 0.01): number {
  const s = String(step || 1);
  return s.includes('.') ? s.split('.')[1].length : 0;
}

export function roundToStep(value: number, step = 0.01): number {
  const dec = stepDecimals(step);
  return Number((Math.round(value / step) * step).toFixed(dec));
}

export function formatStep(value: number, step = 0.01): string {
  return roundToStep(value, step).toFixed(stepDecimals(step));
}

export function ceilToStep(value: number, step = 0.01): number {
  const dec = stepDecimals(step);
  return Number((Math.ceil(value / step - 1e-9) * step).toFixed(dec));
}

export function floorToStep(value: number, step = 0.01): number {
  const dec = stepDecimals(step);
  return Number((Math.floor(value / step + 1e-9) * step).toFixed(dec));
}

export function clampWithinFivePercent(price: number, referencePrice: number, step = 0.01): number {
  if (!referencePrice || referencePrice <= 0) return roundToStep(price, step);
  const minP = Math.max(step, ceilToStep(referencePrice * 0.95, step));
  const maxP = Math.max(minP, floorToStep(referencePrice * 1.05, step));
  const rounded = roundToStep(price, step);
  return Math.min(maxP, Math.max(minP, rounded));
}

/**
 * Faithful TypeScript port of 0xExchange's SimpleOrderBook
 * (strict FIFO price-time priority, GTC limit orders, IOC market orders,
 * and transparent +/-5% order book bands).
 */
export class SimpleOrderBook {
  asset: OrderBookAssetConfig;
  pair: string;
  symbol: string;
  pricePrecision: number;
  qtyPrecision: number;
  bids: BookOrder[] = [];
  asks: BookOrder[] = [];
  ordersById = new Map<number, BookOrder>();
  orderCounter: number;
  tradeCounter: number;
  lastUpdateId: number;

  constructor(assetConfig: OrderBookAssetConfig, counters: { orderCounter?: number; tradeCounter?: number; lastUpdateId?: number } = {}) {
    this.asset = assetConfig;
    this.pair = assetConfig.pair;
    this.symbol = assetConfig.symbol;
    this.pricePrecision = assetConfig.pricePrecision;
    this.qtyPrecision = assetConfig.qtyPrecision;
    this.orderCounter = counters.orderCounter ?? 0;
    this.tradeCounter = counters.tradeCounter ?? 0;
    this.lastUpdateId = counters.lastUpdateId ?? 0;
  }

  private sortBids() {
    this.bids.sort((a, b) => (b.price !== a.price ? b.price - a.price : a.orderId - b.orderId));
  }

  private sortAsks() {
    this.asks.sort((a, b) => (a.price !== b.price ? a.price - b.price : a.orderId - b.orderId));
  }

  bestBid(): BookOrder | null {
    return this.bids.length > 0 ? this.bids[0] : null;
  }

  bestAsk(): BookOrder | null {
    return this.asks.length > 0 ? this.asks[0] : null;
  }

  /**
   * Seeds 10 BUY levels (-0.5%..-5.0%) and 10 SELL levels (+0.5%..+5.0%)
   * around initialPrice while preserving any non-market-maker resting orders.
   */
  refreshMarketMakerBand(initialPrice: number, ownerId = 'MARKET_MAKER', nowMs = Date.now()): BookOrder[] {
    // Remove stale market-maker quotes, preserve student resting limit orders
    this.bids = this.bids.filter((o) => {
      if (o.ownerId === ownerId) {
        this.ordersById.delete(o.orderId);
        return false;
      }
      return true;
    });
    this.asks = this.asks.filter((o) => {
      if (o.ownerId === ownerId) {
        this.ordersById.delete(o.orderId);
        return false;
      }
      return true;
    });

    const baseQty = this.asset.baseOrderQty;
    const steps = 10;
    const created: BookOrder[] = [];
    const timeBucket = Math.floor(nowMs / 3000);

    for (let i = 1; i <= steps; i++) {
      const pctOffset = i * 0.005; // 0.5% .. 5.0%
      const tierMultiplier = 0.8 + i * 0.14;
      const jitter = 1 + Math.sin(timeBucket * 1.7 + i * 2.3) * 0.18;
      const qty = Math.max(this.qtyPrecision, roundToStep(baseQty * tierMultiplier * jitter, this.qtyPrecision));

      const bidPrice = clampWithinFivePercent(initialPrice * (1 - pctOffset), initialPrice, this.pricePrecision);
      const askPrice = clampWithinFivePercent(initialPrice * (1 + pctOffset), initialPrice, this.pricePrecision);

      if (bidPrice > 0) {
        created.push(this.insertRestingOrder({ ownerId, side: 'BUY', price: bidPrice, quantity: qty, timestamp: nowMs - (steps - i) * 100 }));
      }
      created.push(this.insertRestingOrder({ ownerId, side: 'SELL', price: askPrice, quantity: qty, timestamp: nowMs - (steps - i) * 100 }));
    }

    this.sortBids();
    this.sortAsks();
    return created;
  }

  seedInitialBook(initialPrice: number, ownerId = 'MARKET_MAKER', nowMs = Date.now()): BookOrder[] {
    this.bids = [];
    this.asks = [];
    this.ordersById.clear();
    return this.refreshMarketMakerBand(initialPrice, ownerId, nowMs);
  }

  loadRestingOrders(orders: BookOrder[]) {
    for (const o of orders) {
      if (o.status !== 'OPEN' && o.status !== 'PARTIALLY_FILLED') continue;
      if (o.remaining <= 0) continue;
      const copy: BookOrder = { ...o };
      this.ordersById.set(copy.orderId, copy);
      if (copy.side === 'BUY') this.bids.push(copy);
      else this.asks.push(copy);
      if (copy.orderId > this.orderCounter) this.orderCounter = copy.orderId;
    }
    this.sortBids();
    this.sortAsks();
  }

  private insertRestingOrder(params: {
    ownerId: string;
    side: 'BUY' | 'SELL';
    price: number;
    quantity: number;
    timestamp?: number;
    clientOrderId?: string | null;
  }): BookOrder {
    this.orderCounter += 1;
    this.lastUpdateId += 1;
    const timestamp = params.timestamp ?? Date.now();
    const order: BookOrder = {
      orderId: this.orderCounter,
      clientOrderId: params.clientOrderId || `OPX-${this.symbol}-${this.orderCounter}`,
      symbol: this.symbol,
      pair: this.pair,
      ownerId: params.ownerId,
      side: params.side,
      type: 'LIMIT',
      timeInForce: 'GTC',
      price: roundToStep(params.price, this.pricePrecision),
      quantity: roundToStep(params.quantity, this.qtyPrecision),
      filledQuantity: 0,
      remaining: roundToStep(params.quantity, this.qtyPrecision),
      status: 'OPEN',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.ordersById.set(order.orderId, order);
    if (order.side === 'BUY') this.bids.push(order);
    else this.asks.push(order);
    return order;
  }

  isWithinFivePercentBand(price: number, referencePrice: number): boolean {
    if (!referencePrice || referencePrice <= 0) return true;
    return Math.abs(price - referencePrice) / referencePrice <= 0.05 + 1e-6;
  }

  placeOrder(params: {
    ownerId: string;
    side: 'BUY' | 'SELL';
    type?: 'LIMIT' | 'MARKET';
    price?: number | null;
    quantity: number;
    referencePrice: number;
    enforceBand?: boolean;
    timestamp?: number;
    clientOrderId?: string | null;
  }):
    | { accepted: false; reason: string; message: string }
    | { accepted: true; order: BookOrder; trades: BookTrade[]; touchedMakers: BookOrder[] } {
    const normSide = params.side;
    const normType = params.type ?? 'LIMIT';
    const timestamp = params.timestamp ?? Date.now();
    const cleanQty = roundToStep(Number(params.quantity), this.qtyPrecision);

    if (!Number.isFinite(cleanQty) || cleanQty <= 0) {
      return { accepted: false, reason: 'INVALID_QUANTITY', message: 'Quantity must be positive.' };
    }

    const cleanPrice = normType === 'LIMIT' ? roundToStep(Number(params.price), this.pricePrecision) : null;
    if (normType === 'LIMIT') {
      if (cleanPrice === null || !Number.isFinite(cleanPrice) || cleanPrice <= 0) {
        return { accepted: false, reason: 'INVALID_PRICE', message: 'Limit price must be positive.' };
      }
      const oppositeBest = normSide === 'BUY' ? this.bestAsk() : this.bestBid();
      const willCross = oppositeBest
        ? normSide === 'BUY'
          ? cleanPrice >= oppositeBest.price
          : cleanPrice <= oppositeBest.price
        : false;
      if (params.enforceBand && !willCross && !this.isWithinFivePercentBand(cleanPrice, params.referencePrice)) {
        const minAllowed = roundToStep(params.referencePrice * 0.95, this.pricePrecision);
        const maxAllowed = roundToStep(params.referencePrice * 1.05, this.pricePrecision);
        return {
          accepted: false,
          reason: 'PRICE_OUT_OF_5PCT_BAND',
          message: `Limit price Δ${cleanPrice} is outside the ±5% order book band (Δ${minAllowed} – Δ${maxAllowed}).`,
        };
      }
    }

    this.orderCounter += 1;
    this.lastUpdateId += 1;

    const takerOrder: BookOrder = {
      orderId: this.orderCounter,
      clientOrderId: params.clientOrderId || `OPX-${this.symbol}-${this.orderCounter}`,
      symbol: this.symbol,
      pair: this.pair,
      ownerId: params.ownerId,
      side: normSide,
      type: normType,
      timeInForce: normType === 'MARKET' ? 'IOC' : 'GTC',
      price:
        cleanPrice ??
        (normSide === 'BUY'
          ? (this.bestAsk()?.price ?? params.referencePrice)
          : (this.bestBid()?.price ?? params.referencePrice)),
      quantity: cleanQty,
      filledQuantity: 0,
      remaining: cleanQty,
      status: 'OPEN',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const trades: BookTrade[] = [];
    const touchedMakers: BookOrder[] = [];
    const oppositeBook = normSide === 'BUY' ? this.asks : this.bids;

    while (takerOrder.remaining > 0 && oppositeBook.length > 0) {
      const maker = oppositeBook[0];
      if (normType === 'LIMIT' && cleanPrice !== null) {
        const crosses = normSide === 'BUY' ? cleanPrice >= maker.price : cleanPrice <= maker.price;
        if (!crosses) break;
      }

      const fillQty = roundToStep(Math.min(takerOrder.remaining, maker.remaining), this.qtyPrecision);
      if (fillQty <= 0) break;

      const execPrice = maker.price;
      const quoteQuantity = roundToStep(fillQty * execPrice, 0.0001);

      takerOrder.filledQuantity = roundToStep(takerOrder.filledQuantity + fillQty, this.qtyPrecision);
      takerOrder.remaining = roundToStep(takerOrder.remaining - fillQty, this.qtyPrecision);
      takerOrder.updatedAt = timestamp;

      maker.filledQuantity = roundToStep(maker.filledQuantity + fillQty, this.qtyPrecision);
      maker.remaining = roundToStep(maker.remaining - fillQty, this.qtyPrecision);
      maker.updatedAt = timestamp;
      maker.status = maker.remaining <= 0 ? 'FILLED' : 'PARTIALLY_FILLED';

      if (maker.remaining <= 0) oppositeBook.shift();
      touchedMakers.push({ ...maker });

      this.tradeCounter += 1;
      this.lastUpdateId += 1;

      trades.push({
        tradeId: this.tradeCounter,
        symbol: this.symbol,
        pair: this.pair,
        price: execPrice,
        quantity: fillQty,
        quoteQuantity,
        buyerId: normSide === 'BUY' ? takerOrder.ownerId : maker.ownerId,
        sellerId: normSide === 'SELL' ? takerOrder.ownerId : maker.ownerId,
        makerOrderId: maker.orderId,
        takerOrderId: takerOrder.orderId,
        makerOwnerId: maker.ownerId,
        takerOwnerId: takerOrder.ownerId,
        isMakerBuyer: maker.side === 'BUY',
        timestamp,
      });
    }

    if (takerOrder.remaining <= 0) {
      takerOrder.status = 'FILLED';
      if (trades.length > 0 && normType === 'MARKET') {
        const totalQuote = trades.reduce((acc, t) => acc + t.quoteQuantity, 0);
        takerOrder.price = roundToStep(totalQuote / takerOrder.filledQuantity, this.pricePrecision);
      }
    } else if (normType === 'MARKET') {
      takerOrder.status = takerOrder.filledQuantity > 0 ? 'PARTIALLY_FILLED' : 'CANCELLED';
    } else {
      const postRefPrice = trades.length > 0 ? trades[trades.length - 1].price : params.referencePrice;
      if (params.enforceBand && !this.isWithinFivePercentBand(takerOrder.price, postRefPrice)) {
        takerOrder.status = takerOrder.filledQuantity > 0 ? 'PARTIALLY_FILLED' : 'CANCELLED';
      } else {
        takerOrder.status = takerOrder.filledQuantity > 0 ? 'PARTIALLY_FILLED' : 'OPEN';
        this.ordersById.set(takerOrder.orderId, takerOrder);
        if (normSide === 'BUY') {
          this.bids.push(takerOrder);
          this.sortBids();
        } else {
          this.asks.push(takerOrder);
          this.sortAsks();
        }
      }
    }

    if (takerOrder.status === 'FILLED' || takerOrder.status === 'CANCELLED') {
      this.ordersById.set(takerOrder.orderId, takerOrder);
    }

    return { accepted: true, order: { ...takerOrder }, trades, touchedMakers };
  }

  cancelOrder(orderId: number, ownerId: string | null = null) {
    const numericId = Number(orderId);
    const order = this.ordersById.get(numericId);
    if (!order) return { cancelled: false as const, reason: 'ORDER_NOT_FOUND' };
    if (ownerId && order.ownerId !== ownerId) return { cancelled: false as const, reason: 'UNAUTHORIZED' };
    if (order.status === 'FILLED' || order.status === 'CANCELLED') {
      return { cancelled: false as const, reason: 'ALREADY_CLOSED' };
    }
    if (order.side === 'BUY') this.bids = this.bids.filter((o) => o.orderId !== numericId);
    else this.asks = this.asks.filter((o) => o.orderId !== numericId);
    order.status = 'CANCELLED';
    order.updatedAt = Date.now();
    this.lastUpdateId += 1;
    return { cancelled: true as const, order: { ...order } };
  }

  findClosestOrder(currentPrice: number, momentumBias = 0): BookOrder | null {
    const bid = this.bestBid();
    const ask = this.bestAsk();
    if (!bid && !ask) return null;
    if (bid && !ask) return { ...bid };
    if (!bid && ask) return { ...ask };
    const bidDist = Math.abs(currentPrice - bid!.price);
    const askDist = Math.abs(ask!.price - currentPrice);
    const tieThreshold = Math.max(this.pricePrecision * 0.25, currentPrice * 0.0008);
    if (Math.abs(bidDist - askDist) <= tieThreshold) {
      if (momentumBias > 0.05) return { ...ask! };
      if (momentumBias < -0.05) return { ...bid! };
      return (this.lastUpdateId + this.tradeCounter) % 2 === 0 ? { ...ask! } : { ...bid! };
    }
    return bidDist < askDist ? { ...bid! } : { ...ask! };
  }

  getDepth(limit = 20) {
    const aggregate = (list: BookOrder[]) => {
      const levels = new Map<string, number>();
      for (const o of list) {
        const key = formatStep(o.price, this.pricePrecision);
        levels.set(key, (levels.get(key) || 0) + o.remaining);
      }
      return Array.from(levels.entries())
        .slice(0, limit)
        .map(([priceStr, qty]) => [priceStr, formatStep(qty, this.qtyPrecision)]);
    };
    return { lastUpdateId: this.lastUpdateId, bids: aggregate(this.bids), asks: aggregate(this.asks) };
  }

  getTransparentBook(currentPrice: number) {
    const mapOrder = (o: BookOrder) => ({
      orderId: o.orderId,
      clientOrderId: o.clientOrderId,
      ownerId: o.ownerId === 'MARKET_MAKER' ? 'MM' : 'Trader',
      side: o.side,
      price: o.price,
      quantity: o.quantity,
      remaining: o.remaining,
      totalDelta: roundToStep(o.price * o.remaining, 0.01),
      pctFromPrice: currentPrice > 0 ? Number((((o.price - currentPrice) / currentPrice) * 100).toFixed(2)) : 0,
      createdAt: o.createdAt,
    });
    return {
      symbol: this.symbol,
      pair: this.pair,
      currentPrice,
      bestBid: this.bestBid()?.price ?? currentPrice,
      bestAsk: this.bestAsk()?.price ?? currentPrice,
      bids: this.bids.slice(0, 12).map(mapOrder),
      asks: this.asks.slice(0, 12).map(mapOrder),
    };
  }
}
