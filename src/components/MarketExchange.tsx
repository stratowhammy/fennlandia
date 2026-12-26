import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createChart,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { ArrowLeft, ArrowRightLeft, Lock, Shield, TrendingDown, TrendingUp } from 'lucide-react';
import {
  apiBridgeBankMetal,
  apiCancelExchangeOrder,
  apiCloseMarginPosition,
  apiDownloadCandlesCsv,
  apiElmMerchantPay,
  apiGetOrderBook,
  apiGetSimMarket,
  apiOptInMargin,
  apiPlaceExchangeOrder,
  apiStakeOhm,
  apiSubmitPrvTransfer,
  apiUnstakeOhm,
  type SimMarketOverview,
  type TradeableSymbol,
  type TransparentOrderBook,
} from '../api/bankingClient';
import type { PlatformUser } from '../api/client';
import './marketExchange.css';

interface MarketExchangeProps {
  user: PlatformUser;
  onBack: () => void;
  activeTab?: 'markets' | 'portfolio' | 'vault';
  onChangeTab?: (tab: 'markets' | 'portfolio' | 'vault') => void;
}

const SECURITIES: Array<{ symbol: TradeableSymbol; name: string; category: 'Metals' | 'Digital Currency'; note: string }> = [
  { symbol: 'GOLD', name: 'Gold', category: 'Metals', note: 'Precious metal • 0% trade tax' },
  { symbol: 'SILVER', name: 'Silver', category: 'Metals', note: 'Precious metal • 0% trade tax' },
  { symbol: 'BRONZE', name: 'Bronze', category: 'Metals', note: 'Precious metal • 0% trade tax' },
  { symbol: 'ELM', name: 'Elm Transactional', category: 'Digital Currency', note: '0.50%/day avg-balance yield • 1% Δ buy tax' },
  { symbol: 'OHM', name: 'Ohm Staking Reserve', category: 'Digital Currency', note: '0.30%/day staking reward • 1% fee • 1% Δ buy tax' },
  { symbol: 'PRV', name: 'Private Currency', category: 'Digital Currency', note: 'Private transfers • 1–4% fee • 1% Δ buy tax' },
];

const NATIONAL_BANK_ID = 'bank-national-reserve';

function computeSMA(data: Array<{ time: UTCTimestamp; close: number }>, period: number) {
  const out: Array<{ time: UTCTimestamp; value: number }> = [];
  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
    out.push({ time: data[i].time, value: Number((sum / period).toFixed(4)) });
  }
  return out;
}

function computeBB(data: Array<{ time: UTCTimestamp; close: number }>, period: number) {
  const upper: Array<{ time: UTCTimestamp; value: number }> = [];
  const lower: Array<{ time: UTCTimestamp; value: number }> = [];
  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
    const mean = sum / period;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) sq += (data[j].close - mean) ** 2;
    const sd = Math.sqrt(sq / period);
    upper.push({ time: data[i].time, value: Number((mean + 2 * sd).toFixed(4)) });
    lower.push({ time: data[i].time, value: Number(Math.max(0.01, mean - 2 * sd).toFixed(4)) });
  }
  return { upper, lower };
}

export const MarketExchange: React.FC<MarketExchangeProps> = ({
  user,
  onBack,
  activeTab: activeTabProp,
  onChangeTab,
}) => {
  const [internalNavTab, setInternalNavTab] = useState<'markets' | 'portfolio' | 'vault'>('markets');
  const navTab = activeTabProp ?? internalNavTab;
  const setNavTab = (next: 'markets' | 'portfolio' | 'vault') => {
    setInternalNavTab(next);
    onChangeTab?.(next);
  };
  const [exchangeViewMode, setExchangeViewMode] = useState<'full' | 'simple'>(() => {
    try {
      return localStorage.getItem('fenn_exchange_view_mode') === 'simple' ? 'simple' : 'full';
    } catch {
      return 'full';
    }
  });
  const toggleExchangeViewMode = (mode: 'full' | 'simple') => {
    setExchangeViewMode(mode);
    try {
      localStorage.setItem('fenn_exchange_view_mode', mode);
    } catch {
      /* ignore */
    }
  };
  const [market, setMarket] = useState<SimMarketOverview | null>(null);
  const [selected, setSelected] = useState<TradeableSymbol>('GOLD');
  const [book, setBook] = useState<TransparentOrderBook | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | 'Metals' | 'Digital Currency'>('ALL');
  const [subTab, setSubTab] = useState<'tape' | 'open-positions' | 'open-orders' | 'my-trades'>('tape');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [flashMap, setFlashMap] = useState<Record<string, 'up' | 'down'>>({});
  const prevPricesRef = useRef<Record<string, number>>({});
  const seenLiqIdsRef = useRef<Set<string>>(new Set());
  const lastFitKeyRef = useRef<string>('');
  const selectedRef = useRef<TradeableSymbol>('GOLD');
  selectedRef.current = selected;

  // Order Entry Ticket state (Market is default, Spot UI is default)
  const [orderUiMode, setOrderUiMode] = useState<'spot' | 'margin'>('spot');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [marginSide, setMarginSide] = useState<'LONG' | 'SHORT'>('LONG');
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET'>('MARKET');
  const [limitPrice, setLimitPrice] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [leverage, setLeverage] = useState<number>(1);
  const [tpPrice, setTpPrice] = useState<string>('');
  const [slPrice, setSlPrice] = useState<string>('');

  // Margin Opt-In Modal state
  const [showMarginModal, setShowMarginModal] = useState(false);
  const [marginAckChecked, setMarginAckChecked] = useState(false);
  const [marginOptInBusy, setMarginOptInBusy] = useState(false);

  // Chart Overlay Toggles & Hovered Bar state
  const [smaOn, setSmaOn] = useState<Record<number, boolean>>({ 20: true, 50: false, 100: false, 200: false });
  const [bbOn, setBbOn] = useState<Record<number, boolean>>({ 20: false, 50: false, 100: false, 200: false });
  const [hoveredCandle, setHoveredCandle] = useState<{
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
  } | null>(null);

  // Vault & Staking state
  const [bridgeAsset, setBridgeAsset] = useState('BRONZE');
  const [bridgeAmt, setBridgeAmt] = useState(1);
  const [prvRecipient, setPrvRecipient] = useState('');
  const [prvAmount, setPrvAmount] = useState(1);
  const [prvMode, setPrvMode] = useState<'market' | 'custom'>('market');
  const [prvMaxFee, setPrvMaxFee] = useState(5.0);
  const [prvConfirmModal, setPrvConfirmModal] = useState<{ minMinutes: number; maxMinutes: number } | null>(null);
  const [ohmAmt, setOhmAmt] = useState(1);
  const [elmAmt, setElmAmt] = useState(5);
  const [elmItem, setElmItem] = useState('Classroom Reward');

  // Lightweight-charts refs (Full & Simple)
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const overlaySeriesRef = useRef<Array<ISeriesApi<'Line'>>>([]);

  const simpleChartContainerRef = useRef<HTMLDivElement | null>(null);
  const simpleChartRef = useRef<IChartApi | null>(null);
  const simpleAreaSeriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const [hoveredSimplePrice, setHoveredSimplePrice] = useState<{ time: number; value: number } | null>(null);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadMarket = async (silent = false) => {
    const sym = selectedRef.current;
    const [m, b] = await Promise.all([apiGetSimMarket(), apiGetOrderBook(sym)]);
    // Detect live price ticks for flash highlight animations
    const changes: Record<string, 'up' | 'down'> = {};
    for (const a of m.assets) {
      const next = Number(a.current_price);
      const prev = prevPricesRef.current[a.symbol];
      if (prev !== undefined && Math.abs(next - prev) > 0.00001) {
        changes[a.symbol] = next > prev ? 'up' : 'down';
      }
      prevPricesRef.current[a.symbol] = next;
    }
    if (Object.keys(changes).length > 0) {
      setFlashMap((prev) => ({ ...prev, ...changes }));
      window.setTimeout(() => {
        setFlashMap((prev) => {
          const copy = { ...prev };
          for (const k of Object.keys(changes)) delete copy[k];
          return copy;
        });
      }, 650);
    }
    // Detect newly triggered LIQUIDATION events
    const liqTrades = (m.myTrades ?? []).filter((t) => t.event_type === 'LIQUIDATION');
    if (!silent && seenLiqIdsRef.current.size === 0) {
      for (const lt of liqTrades) seenLiqIdsRef.current.add(lt.id);
    } else {
      for (const lt of liqTrades) {
        if (!seenLiqIdsRef.current.has(lt.id)) {
          seenLiqIdsRef.current.add(lt.id);
          flash(
            'err',
            `LIQUIDATION ALERT: Your ${lt.symbol} position was liquidated at Δ${Number(lt.unit_price_delta).toFixed(2)}.`
          );
        }
      }
    }
    setMarket(m);
    if (selectedRef.current === sym) {
      setBook(b);
    }
    if (!silent) {
      const active = m.assets.find((a) => a.symbol === sym);
      if (active && !limitPrice) {
        setLimitPrice(Number(active.current_price).toFixed(2));
      }
    }
  };

  useEffect(() => {
    loadMarket(false).catch((err) => flash('err', err.message));
  }, []);

  // Poll every 3s for real-time trading activity (pauses when tab is hidden)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      loadMarket(true).catch(() => {});
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setHoveredCandle(null);
    setHoveredSimplePrice(null);
    apiGetOrderBook(selected)
      .then((b) => {
        setBook(b);
        setLimitPrice(Number(b.currentPrice).toFixed(2));
      })
      .catch(() => {});
  }, [selected]);

  const activeAsset = market?.assets.find((a) => a.symbol === selected);
  const activeMeta = SECURITIES.find((s) => s.symbol === selected)!;
  const activeCandles = useMemo(
    () => (market?.candles ?? []).filter((c) => c.symbol === selected),
    [market?.candles, selected]
  );

  // Build / update TradingView Lightweight Charts Candlestick chart (Full Terminal)
  useEffect(() => {
    if (exchangeViewMode !== 'full' || navTab !== 'markets' || !chartContainerRef.current) return;
    const container = chartContainerRef.current;

    if (!chartRef.current) {
      const chart = createChart(container, {
        width: container.clientWidth || 640,
        height: 310,
        layout: {
          background: { type: ColorType.Solid, color: '#131722' },
          textColor: '#8b95ad',
        },
        grid: {
          vertLines: { color: '#1e2536' },
          horzLines: { color: '#1e2536' },
        },
        crosshair: { mode: 0 },
        rightPriceScale: { borderColor: '#242b3d' },
        timeScale: { borderColor: '#242b3d', timeVisible: true },
      });
      const candleSeries = chart.addCandlestickSeries({
        upColor: '#16c784',
        downColor: '#ea3943',
        borderVisible: false,
        wickUpColor: '#16c784',
        wickDownColor: '#ea3943',
      });
      chartRef.current = chart;
      candleSeriesRef.current = candleSeries;

      chart.subscribeCrosshairMove((param) => {
        if (!param.time || !candleSeriesRef.current) {
          setHoveredCandle(null);
          return;
        }
        const data = param.seriesData.get(candleSeriesRef.current) as
          | { time: number; open: number; high: number; low: number; close: number }
          | undefined;
        if (data && typeof data.open === 'number' && typeof data.close === 'number') {
          setHoveredCandle({
            time: Number(data.time),
            open: data.open,
            high: data.high,
            low: data.low,
            close: data.close,
          });
        } else {
          setHoveredCandle(null);
        }
      });

      const onResize = () => {
        if (chartRef.current && container) {
          chartRef.current.applyOptions({ width: container.clientWidth || 640 });
        }
      };
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('resize', onResize);
        chart.remove();
        chartRef.current = null;
        candleSeriesRef.current = null;
        overlaySeriesRef.current = [];
      };
    }
    return undefined;
  }, [navTab, exchangeViewMode]);

  useEffect(() => {
    const chart = chartRef.current;
    const cSeries = candleSeriesRef.current;
    if (exchangeViewMode !== 'full' || !chart || !cSeries || activeCandles.length === 0) return;

    // Build strictly monotonic UTC timestamps from candle created_at
    let lastTs = 0;
    const mapped = activeCandles.map((c, idx) => {
      const parsed = c.created_at ? Math.floor(Date.parse(c.created_at) / 1000) : NaN;
      const raw = Number.isFinite(parsed) && parsed > 0 ? parsed : Math.floor(Date.now() / 1000) - (activeCandles.length - idx) * 900;
      const ts = raw > lastTs ? raw : lastTs + 60;
      lastTs = ts;
      return {
        time: ts as UTCTimestamp,
        open: Number(c.open_price),
        high: Number(c.high_price),
        low: Number(c.low_price),
        close: Number(c.close_price),
      };
    });
    cSeries.setData(mapped);

    // Clear old overlays
    for (const s of overlaySeriesRef.current) {
      try { chart.removeSeries(s); } catch { /* ignore */ }
    }
    overlaySeriesRef.current = [];

    const smaColors: Record<number, string> = { 20: '#38bdf8', 50: '#f59e0b', 100: '#c084fc', 200: '#f472b6' };
    for (const p of [20, 50, 100, 200]) {
      if (smaOn[p] && mapped.length >= p) {
        const line = chart.addLineSeries({ color: smaColors[p], lineWidth: 1, priceLineVisible: false });
        line.setData(computeSMA(mapped, p));
        overlaySeriesRef.current.push(line);
      }
      if (bbOn[p] && mapped.length >= p) {
        const bb = computeBB(mapped, p);
        const upLine = chart.addLineSeries({ color: 'rgba(148,163,184,0.55)', lineWidth: 1, lineStyle: 2, priceLineVisible: false });
        const loLine = chart.addLineSeries({ color: 'rgba(148,163,184,0.55)', lineWidth: 1, lineStyle: 2, priceLineVisible: false });
        upLine.setData(bb.upper);
        loLine.setData(bb.lower);
        overlaySeriesRef.current.push(upLine, loLine);
      }
    }
    const fitKey = `${exchangeViewMode}:${navTab}:${selected}`;
    if (lastFitKeyRef.current !== fitKey) {
      chart.timeScale().fitContent();
      lastFitKeyRef.current = fitKey;
    }
  }, [activeCandles, smaOn, bbOn, navTab, selected, exchangeViewMode]);

  // Build / update Simplified Area Price Chart (Simple View)
  useEffect(() => {
    if (exchangeViewMode !== 'simple' || !simpleChartContainerRef.current) return;
    const container = simpleChartContainerRef.current;

    if (!simpleChartRef.current) {
      const chart = createChart(container, {
        width: container.clientWidth || 640,
        height: 260,
        layout: {
          background: { type: ColorType.Solid, color: '#131722' },
          textColor: '#8b95ad',
        },
        grid: {
          vertLines: { color: '#1e2536' },
          horzLines: { color: '#1e2536' },
        },
        crosshair: { mode: 0 },
        rightPriceScale: { borderColor: '#242b3d' },
        timeScale: { borderColor: '#242b3d', timeVisible: true },
      });
      const areaSeries = chart.addAreaSeries({
        lineColor: '#16c784',
        topColor: 'rgba(22, 199, 132, 0.28)',
        bottomColor: 'rgba(22, 199, 132, 0.02)',
        lineWidth: 2,
      });
      simpleChartRef.current = chart;
      simpleAreaSeriesRef.current = areaSeries;

      chart.subscribeCrosshairMove((param) => {
        if (!param.time || !simpleAreaSeriesRef.current) {
          setHoveredSimplePrice(null);
          return;
        }
        const data = param.seriesData.get(simpleAreaSeriesRef.current) as
          | { time: number; value: number }
          | undefined;
        if (data && typeof data.value === 'number') {
          setHoveredSimplePrice({ time: Number(data.time), value: data.value });
        } else {
          setHoveredSimplePrice(null);
        }
      });

      const onResize = () => {
        if (simpleChartRef.current && container) {
          simpleChartRef.current.applyOptions({ width: container.clientWidth || 640 });
        }
      };
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('resize', onResize);
        chart.remove();
        simpleChartRef.current = null;
        simpleAreaSeriesRef.current = null;
      };
    }
    return undefined;
  }, [exchangeViewMode]);

  useEffect(() => {
    const chart = simpleChartRef.current;
    const areaSeries = simpleAreaSeriesRef.current;
    if (exchangeViewMode !== 'simple' || !chart || !areaSeries || activeCandles.length === 0) return;

    let lastTs = 0;
    const mapped = activeCandles.map((c, idx) => {
      const parsed = c.created_at ? Math.floor(Date.parse(c.created_at) / 1000) : NaN;
      const raw = Number.isFinite(parsed) && parsed > 0 ? parsed : Math.floor(Date.now() / 1000) - (activeCandles.length - idx) * 900;
      const ts = raw > lastTs ? raw : lastTs + 60;
      lastTs = ts;
      return {
        time: ts as UTCTimestamp,
        value: Number(c.close_price),
      };
    });
    const isUp = mapped.length < 2 || mapped[mapped.length - 1].value >= mapped[0].value;
    areaSeries.applyOptions({
      lineColor: isUp ? '#16c784' : '#ea3943',
      topColor: isUp ? 'rgba(22, 199, 132, 0.28)' : 'rgba(234, 57, 67, 0.28)',
      bottomColor: isUp ? 'rgba(22, 199, 132, 0.02)' : 'rgba(234, 57, 67, 0.02)',
    });
    areaSeries.setData(mapped);
    chart.timeScale().fitContent();
  }, [activeCandles, selected, exchangeViewMode]);

  const navValue = useMemo(() => {
    if (!market) return 0;
    let total = market.balances.DELTA?.balance ?? 0;
    total += market.balances.DELTA?.escrowedBalance ?? 0;
    for (const s of SECURITIES) {
      const a = market.assets.find((x) => x.symbol === s.symbol);
      const b = market.balances[s.symbol];
      const units = (b?.balance ?? 0) + (b?.stakedBalance ?? 0) + (b?.escrowedBalance ?? 0);
      total += units * Number(a?.current_price ?? 0);
    }
    for (const pos of market.openPositions ?? []) {
      const a = market.assets.find((x) => x.symbol === pos.symbol);
      const spot = Number(a?.current_price ?? pos.entry_price);
      const pnl =
        pos.position_side === 'LONG'
          ? (spot - Number(pos.entry_price)) * Number(pos.quantity)
          : (Number(pos.entry_price) - spot) * Number(pos.quantity);
      total += Math.max(0, Number(pos.initial_margin_delta) + pnl);
    }
    return total;
  }, [market]);

  const filteredSecurities = SECURITIES.filter((s) => {
    if (catFilter !== 'ALL' && s.category !== catFilter) return false;
    const q = search.trim().toLowerCase();
    if (q && !s.symbol.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const marginEnabled = Boolean(market?.marginEnabled ?? user.marginEnabled);
  const inMarginUi = exchangeViewMode === 'full' && marginEnabled && orderUiMode === 'margin';
  const midPrice = Number(activeAsset?.current_price ?? 0);
  const priceForEst = orderType === 'LIMIT' ? Number(limitPrice) || midPrice : midPrice;
  const estGross = priceForEst * qty;
  const isMetal = activeMeta.category === 'Metals';
  const effectiveLeverage = inMarginUi ? leverage : 1;
  const effectiveSide: 'BUY' | 'SELL' =
    exchangeViewMode === 'full'
      ? inMarginUi
        ? marginSide === 'LONG'
          ? 'BUY'
          : 'SELL'
        : side
      : side;
  const isShortMode = inMarginUi && marginSide === 'SHORT';
  const estTax = !isMetal && effectiveSide === 'BUY' ? estGross * 0.01 : 0;
  const estInitialMargin = estGross / effectiveLeverage;
  const estLiqPrice =
    inMarginUi && priceForEst > 0
      ? isShortMode
        ? priceForEst * (1 + 0.95 / effectiveLeverage)
        : effectiveLeverage > 1
          ? priceForEst * (1 - 0.95 / effectiveLeverage)
          : null
      : null;

  const parsedTp = tpPrice.trim() ? Number(tpPrice) : null;
  const parsedSl = slPrice.trim() ? Number(slPrice) : null;
  const tpSlActive = exchangeViewMode === 'full' && (inMarginUi || side === 'BUY');
  let tpSlError: string | null = null;
  if (tpSlActive && priceForEst > 0) {
    if (parsedTp !== null) {
      if (!Number.isFinite(parsedTp) || parsedTp <= 0) tpSlError = 'Take Profit must be positive.';
      else if (!isShortMode && parsedTp <= priceForEst) tpSlError = 'Long TP must be greater than entry price.';
      else if (isShortMode && parsedTp >= priceForEst) tpSlError = 'Short TP must be less than entry price.';
    }
    if (!tpSlError && parsedSl !== null) {
      if (!Number.isFinite(parsedSl) || parsedSl <= 0) tpSlError = 'Stop Loss must be positive.';
      else if (!isShortMode && parsedSl >= priceForEst) tpSlError = 'Long SL must be less than entry price.';
      else if (isShortMode && parsedSl <= priceForEst) tpSlError = 'Short SL must be greater than entry price.';
    }
  }

  const estProfitDelta =
    tpSlActive && priceForEst > 0 && parsedTp !== null && Number.isFinite(parsedTp) && (isShortMode ? parsedTp < priceForEst : parsedTp > priceForEst)
      ? (isShortMode ? priceForEst - parsedTp : parsedTp - priceForEst) * qty
      : null;
  const estProfitPct =
    estProfitDelta !== null && estInitialMargin > 0 ? (estProfitDelta / estInitialMargin) * 100 : null;

  const estLossDelta =
    tpSlActive && priceForEst > 0 && parsedSl !== null && Number.isFinite(parsedSl) && parsedSl > 0 && (isShortMode ? parsedSl > priceForEst : parsedSl < priceForEst)
      ? (isShortMode ? parsedSl - priceForEst : priceForEst - parsedSl) * qty
      : null;
  const estLossPct =
    estLossDelta !== null && estInitialMargin > 0 ? (estLossDelta / estInitialMargin) * 100 : null;

  const high24 = activeCandles.length ? Math.max(...activeCandles.map((c) => Number(c.high_price))) : midPrice;
  const low24 = activeCandles.length ? Math.min(...activeCandles.map((c) => Number(c.low_price))) : midPrice;
  const curDiff = activeAsset ? Number(activeAsset.current_price) - Number(activeAsset.prev_price) : 0;
  const chgPct = activeAsset && activeAsset.prev_price > 0
    ? (curDiff / activeAsset.prev_price) * 100
    : 0;
  const latestCandle = activeCandles.length > 0 ? activeCandles[activeCandles.length - 1] : null;
  const barOpen = hoveredCandle ? hoveredCandle.open : Number(latestCandle?.open_price ?? midPrice);
  const barHigh = hoveredCandle ? hoveredCandle.high : Number(latestCandle?.high_price ?? midPrice);
  const barLow = hoveredCandle ? hoveredCandle.low : Number(latestCandle?.low_price ?? midPrice);
  const barClose = hoveredCandle ? hoveredCandle.close : Number(latestCandle?.close_price ?? midPrice);
  const barDiff = barClose - barOpen;
  const barPct = barOpen > 0 ? (barDiff / barOpen) * 100 : 0;

  const handleSubmitOrder = async (e: React.FormEvent, overrideType?: 'LIMIT' | 'MARKET') => {
    e.preventDefault();
    const effectiveType = overrideType ?? orderType;
    const isSimple = exchangeViewMode === 'simple';
    if (!isSimple && tpSlError) {
      flash('err', tpSlError);
      return;
    }
    const orderSide = isSimple ? side : effectiveSide;
    const useMarginPayload = !isSimple && (inMarginUi || (side === 'BUY' && (parsedTp !== null || parsedSl !== null)));
    try {
      const res = await apiPlaceExchangeOrder({
        symbol: selected,
        side: orderSide,
        type: effectiveType,
        price: effectiveType === 'LIMIT' ? Number(limitPrice) : undefined,
        quantity: qty,
        enforceBand: true,
        ...(useMarginPayload
          ? {
              leverage: effectiveLeverage,
              positionSide: isShortMode ? 'SHORT' : 'LONG',
              takeProfitPrice: parsedTp,
              stopLossPrice: parsedSl,
            }
          : {}),
      });
      flash(
        'ok',
        res.filledQuantity > 0
          ? `${isShortMode ? 'SHORT' : orderSide} filled ${res.filledQuantity} ${selected} @ Δ${res.lastPrice.toFixed(2)} (tax: Δ${res.entryTaxDelta.toFixed(2)}, fee: ${res.protocolFeeAmount.toFixed(4)} ${selected}).`
          : `Limit ${isShortMode ? 'SHORT' : orderSide} order #${res.order.orderId} placed at Δ${res.order.price.toFixed(2)}.`
      );
      if (!isSimple) {
        setTpPrice('');
        setSlPrice('');
      }
      await loadMarket();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Order rejected.');
    }
  };

  const handleAcceptMargin = async () => {
    if (!marginAckChecked || marginOptInBusy) return;
    setMarginOptInBusy(true);
    try {
      await apiOptInMargin();
      setShowMarginModal(false);
      setMarginAckChecked(false);
      flash('ok', 'Margin & Leverage (up to 5x) unlocked on Full Terminal!');
      await loadMarket();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not enable margin.');
    } finally {
      setMarginOptInBusy(false);
    }
  };

  const handlePrvSend = async (confirmQueue = false) => {
    try {
      const r = await apiSubmitPrvTransfer({
        recipientAccount: prvRecipient.trim(),
        amount: prvAmount,
        mode: prvMode,
        maxFeePct: prvMode === 'custom' ? prvMaxFee : undefined,
        confirmQueue,
      });
      if (r.status === 'NEEDS_CONFIRMATION') {
        setPrvConfirmModal({ minMinutes: r.minMinutes ?? 10, maxMinutes: r.maxMinutes ?? 30 });
        return;
      }
      setPrvConfirmModal(null);
      flash(
        'ok',
        r.status === 'SETTLED'
          ? `PRV transfer settled! Fee: ${r.feePaid} PRV (${r.liveFeePct}%).`
          : `PRV transfer queued (estimated ${r.minMinutes}–${r.maxMinutes} minutes).`
      );
      await loadMarket();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'PRV transfer failed.');
    }
  };

  const maxAskSize = Math.max(0.01, ...(book?.asks ?? []).map((r) => r.remaining));
  const maxBidSize = Math.max(0.01, ...(book?.bids ?? []).map((r) => r.remaining));
  const spreadPct =
    book && book.bestBid > 0 && book.bestAsk > 0
      ? (((book.bestAsk - book.bestBid) / book.currentPrice) * 100).toFixed(2)
      : '—';

  return (
    <div className="fenn-exchange-root">
      {/* Top Persistent Header & 6-Security Benchmark Bar */}
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" onClick={onBack} className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ArrowLeft className="w-3.5 h-3.5" /> Hub
          </button>
          <div>
            <div style={{ fontWeight: 800, fontSize: 14 }}>Fennlandia Exchange</div>
            <div className="small muted">Prices &amp; Trades in Delta (Δ)</div>
          </div>
        </div>

        <div className="topbar-benchmarks">
          {SECURITIES.map((s) => {
            const a = market?.assets.find((x) => x.symbol === s.symbol);
            return (
              <button
                key={s.symbol}
                type="button"
                onClick={() => { setSelected(s.symbol); setNavTab('markets'); }}
                className={`bench-pill ${selected === s.symbol ? 'active' : ''}`}
              >
                <span className="bench-sym">{s.symbol}</span>
                <span className="mono">Δ{Number(a?.current_price ?? 0).toFixed(2)}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="view-mode-toggle" role="group" aria-label="Exchange View Mode">
            <button
              type="button"
              className={`view-mode-btn ${exchangeViewMode === 'simple' ? 'active' : ''}`}
              onClick={() => toggleExchangeViewMode('simple')}
            >
              Simple View
            </button>
            <button
              type="button"
              className={`view-mode-btn ${exchangeViewMode === 'full' ? 'active' : ''}`}
              onClick={() => toggleExchangeViewMode('full')}
            >
              Full Terminal
            </button>
          </div>
          <div className="session-pill">
            <span className={`session-dot ${market?.paused ? 'paused' : 'live'}`} />
            <span>Day {market?.dayNumber ?? 1}/140 · {market?.paused ? 'PAUSED' : 'LIVE'}</span>
          </div>
          <span className="mono small muted">#{user.accountNumber}</span>
          <div style={{ padding: '4px 10px', borderRadius: 6, background: '#131722', border: '1px solid #242b3d', fontSize: 12 }}>
            <span className="muted">Total Value: </span>
            <strong className="mono up">Δ{navValue.toFixed(2)}</strong>
          </div>
        </div>
      </header>

      {/* Primary Nav — strictly Markets, Portfolio, Vault & Staking (NO News, Stocks, ETFs, or Bonds) */}
      {exchangeViewMode === 'full' && (
        <nav className="main-nav">
          <button type="button" className={`nav-tab ${navTab === 'markets' ? 'active' : ''}`} onClick={() => setNavTab('markets')}>
            Markets (6)
          </button>
          <button type="button" className={`nav-tab ${navTab === 'portfolio' ? 'active' : ''}`} onClick={() => setNavTab('portfolio')}>
            Portfolio
          </button>
          <button type="button" className={`nav-tab ${navTab === 'vault' ? 'active' : ''}`} onClick={() => setNavTab('vault')}>
            Vault &amp; Staking
          </button>
        </nav>
      )}

      <main className="workspace">
        {notice && (
          <div
            style={{
              marginBottom: 10,
              padding: '8px 12px',
              borderRadius: 8,
              border: `1px solid ${notice.kind === 'ok' ? 'rgba(22,199,132,0.45)' : 'rgba(234,57,67,0.45)'}`,
              background: notice.kind === 'ok' ? 'rgba(22,199,132,0.12)' : 'rgba(234,57,67,0.12)',
              color: notice.kind === 'ok' ? '#6ee7b7' : '#fda4af',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {notice.text}
          </div>
        )}

        {/* SIMPLIFIED EXCHANGE VIEW */}
        {exchangeViewMode === 'simple' && (
          <div className="simple-grid">
            <div className="center-col">
              {/* 6-Security Selector Strip */}
              <div className="simple-sec-strip">
                {SECURITIES.map((s) => {
                  const a = market?.assets.find((x) => x.symbol === s.symbol);
                  const price = Number(a?.current_price ?? 0);
                  const chg = a && a.prev_price > 0 ? ((price - a.prev_price) / a.prev_price) * 100 : 0;
                  return (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => setSelected(s.symbol)}
                      className={`simple-sec-card ${selected === s.symbol ? 'active' : ''}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 13 }}>{s.symbol}</strong>
                        <span className={`mono small ${chg >= 0 ? 'up' : 'down'}`}>
                          {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%
                        </span>
                      </div>
                      <div className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {s.name}
                      </div>
                      <div className={`mono ${flashMap[s.symbol] ? `price-flash-${flashMap[s.symbol]}` : ''}`} style={{ fontWeight: 700, fontSize: 14 }}>
                        Δ{price.toFixed(2)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Simplified Price Graph */}
              <div className="panel">
                <div className="tv-chart-header">
                  <div className="tv-chart-title">
                    <span style={{ fontWeight: 700 }}>{selected}/Δ</span>
                    <span className="muted">·</span>
                    <span className="muted">{activeMeta.name}</span>
                    <span className={`tv-live-dot ${market?.paused ? 'paused' : 'live'}`} title={market?.paused ? 'Market Paused' : 'Live Market'} />
                  </div>
                  <div className="tv-chart-metrics">
                    <span className="mono" style={{ fontWeight: 700 }}>
                      Δ{(hoveredSimplePrice ? hoveredSimplePrice.value : midPrice).toFixed(2)}
                    </span>
                    <span className={`mono ${chgPct >= 0 ? 'up' : 'down'}`} title="Most current change">
                      {curDiff >= 0 ? '+' : '-'}Δ{Math.abs(curDiff).toFixed(2)} ({chgPct >= 0 ? '+' : ''}{chgPct.toFixed(2)}%)
                    </span>
                    <button
                      type="button"
                      className="btn-mini"
                      onClick={() => simpleChartRef.current?.timeScale().fitContent()}
                    >
                      Fit
                    </button>
                  </div>
                </div>
                <div ref={simpleChartContainerRef} style={{ width: '100%', minHeight: 260 }} />
              </div>

              {/* Simplified Portfolio */}
              <div className="panel">
                <div className="panel-header">
                  <h3>My Portfolio</h3>
                  <div style={{ display: 'flex', gap: 14, fontSize: 12 }}>
                    <span>
                      <span className="muted">Cash: </span>
                      <strong className="mono">Δ{(market?.balances.DELTA?.balance ?? 0).toFixed(2)}</strong>
                    </span>
                    <span>
                      <span className="muted">Total Value: </span>
                      <strong className="mono up">Δ{navValue.toFixed(2)}</strong>
                    </span>
                  </div>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Security</th>
                      <th>Units</th>
                      <th>Avg Entry (Δ)</th>
                      <th>Current (Δ)</th>
                      <th>vs Entry</th>
                      <th>Value (Δ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SECURITIES.map((s) => {
                      const a = market?.assets.find((x) => x.symbol === s.symbol);
                      const b = market?.balances[s.symbol];
                      const totalUnits = (b?.balance ?? 0) + (b?.stakedBalance ?? 0) + (b?.escrowedBalance ?? 0);
                      const spotPrice = Number(a?.current_price ?? 0);
                      const avgEntry = market?.avgEntryPrices?.[s.symbol];
                      const hasEntry = totalUnits > 0 && avgEntry !== undefined && avgEntry > 0;
                      const entryDiff = hasEntry ? spotPrice - avgEntry : 0;
                      const entryPct = hasEntry ? (entryDiff / avgEntry) * 100 : 0;
                      return (
                        <tr
                          key={s.symbol}
                          onClick={() => setSelected(s.symbol)}
                          style={{ cursor: 'pointer', background: selected === s.symbol ? 'rgba(59, 130, 246, 0.08)' : undefined }}
                        >
                          <td className="mono" style={{ fontWeight: 700 }}>{s.symbol}</td>
                          <td className="mono">{totalUnits.toFixed(2)}</td>
                          <td className="mono">{hasEntry ? `Δ${avgEntry.toFixed(2)}` : '—'}</td>
                          <td className="mono">Δ{spotPrice.toFixed(2)}</td>
                          <td className={`mono ${hasEntry ? (entryDiff >= 0 ? 'up' : 'down') : 'muted'}`}>
                            {hasEntry
                              ? `${entryDiff >= 0 ? '+' : '-'}Δ${Math.abs(entryDiff).toFixed(2)} (${entryPct >= 0 ? '+' : ''}${entryPct.toFixed(2)}%)`
                              : '—'}
                          </td>
                          <td className="mono up" style={{ fontWeight: 700 }}>Δ{(totalUnits * spotPrice).toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Column: Simplified Market Buy / Sell Ticket */}
            <div className="right-col">
              <div className="panel">
                <div className="panel-header">
                  <h3>Trade {selected} at Market</h3>
                  <span className={`badge ${isMetal ? 'badge-metal' : ''}`}>{activeMeta.category}</span>
                </div>
                <div className="ticket-sides">
                  <button type="button" className={`side-btn ${side === 'BUY' ? 'active buy' : ''}`} onClick={() => setSide('BUY')}>
                    Buy {selected}
                  </button>
                  <button type="button" className={`side-btn ${side === 'SELL' ? 'active sell' : ''}`} onClick={() => setSide('SELL')}>
                    Sell {selected}
                  </button>
                </div>

                <form className="ticket-form" onSubmit={(e) => handleSubmitOrder(e, 'MARKET')}>
                  <div className="ticket-summary">
                    <div className="summary-line">
                      <span className="muted">Market Rate</span>
                      <strong className="mono">Δ{midPrice.toFixed(2)}</strong>
                    </div>
                    <div className="summary-line">
                      <span className="muted">Available</span>
                      <strong className="mono">
                        {side === 'BUY'
                          ? `Δ${(market?.balances.DELTA?.balance ?? 0).toFixed(2)}`
                          : `${(market?.balances[selected]?.balance ?? 0).toFixed(2)} ${selected}`}
                      </strong>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                      <span>Quantity ({selected})</span>
                      <span className="muted">Instant Market Order</span>
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      style={{ width: '100%' }}
                      value={qty}
                      onChange={(e) => setQty(Math.max(0.1, Number(e.target.value)))}
                      required
                    />
                    <div className="quick-pcts">
                      {[1, 5, 10].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className="btn-mini"
                          onClick={() => setQty(preset)}
                        >
                          {preset}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={() => {
                          if (side === 'BUY') {
                            const cash = market?.balances.DELTA?.balance ?? 0;
                            const mult = isMetal ? 1 : 1.01;
                            const maxBuy = midPrice > 0 ? Math.floor((cash / (midPrice * mult)) * 100) / 100 : 0;
                            setQty(Math.max(0.1, maxBuy));
                          } else {
                            const avail = market?.balances[selected]?.balance ?? 0;
                            setQty(Math.max(0.1, Math.floor(avail * 100) / 100));
                          }
                        }}
                      >
                        Max
                      </button>
                    </div>
                  </div>

                  <div className="ticket-summary">
                    <div className="summary-line">
                      <span className="muted">Est. Total</span>
                      <strong className="mono">Δ{(midPrice * qty).toFixed(2)}</strong>
                    </div>
                    <div className="summary-line">
                      <span className="muted">Entry Tax</span>
                      <strong className="mono">
                        {isMetal || side === 'SELL' ? '0% (Δ0.00)' : `1% (Δ${(midPrice * qty * 0.01).toFixed(2)})`}
                      </strong>
                    </div>
                  </div>

                  <button type="submit" className={side === 'BUY' ? 'btn-buy' : 'btn-sell'}>
                    {side === 'BUY' ? 'Buy' : 'Sell'} {selected} at Market
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* MARKETS VIEW — 0xExchange 3-Column Trading Terminal */}
        {exchangeViewMode === 'full' && navTab === 'markets' && (
          <div className="trade-grid">
            {/* Left Watchlist (6 Securities) */}
            <aside className="panel watchlist-panel">
              <div className="panel-header">
                <h3>Listed Securities (6)</h3>
                <span className="small muted">Quoted in Δ</span>
              </div>
              <div className="watchlist-filters">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search metal or currency..."
                />
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}>
                  <option value="ALL">All Securities (6)</option>
                  <option value="Metals">Metals (3)</option>
                  <option value="Digital Currency">Digital Currencies (3)</option>
                </select>
              </div>
              <div>
                {filteredSecurities.map((s) => {
                  const a = market?.assets.find((x) => x.symbol === s.symbol);
                  const chg = a && a.prev_price > 0 ? ((a.current_price - a.prev_price) / a.prev_price) * 100 : 0;
                  return (
                    <div
                      key={s.symbol}
                      onClick={() => setSelected(s.symbol)}
                      className={`wl-row ${selected === s.symbol ? 'active' : ''}`}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 12 }}>{s.symbol}</div>
                        <div className="small muted">{s.name}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className={`mono ${flashMap[s.symbol] ? `price-flash-${flashMap[s.symbol]}` : ''}`} style={{ fontWeight: 700, padding: '0 3px' }}>
                          Δ{Number(a?.current_price ?? 0).toFixed(2)}
                        </div>
                        <div className={`mono small ${chg >= 0 ? 'up' : 'down'}`}>
                          {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Center Column: Asset Header + Candlestick Chart + Activity Panel */}
            <div className="center-col">
              <div className="panel asset-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{selected}/Δ</h2>
                    <span className={`badge ${isMetal ? 'badge-metal' : ''}`}>{activeMeta.category}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 2 }}>
                    {activeMeta.name} — {activeMeta.note}
                  </div>
                </div>
                <div className="asset-stats-row">
                  <div className="stat-item">
                    <span className="stat-label">Last Price</span>
                    <span className={`stat-value price-big ${flashMap[selected] ? `price-flash-${flashMap[selected]}` : ''}`} style={{ padding: '0 4px' }}>
                      Δ{midPrice.toFixed(2)}
                    </span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">24h Change</span>
                    <span className={`stat-value ${chgPct >= 0 ? 'up' : 'down'}`}>
                      {chgPct >= 0 ? '+' : ''}{chgPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">High / Low</span>
                    <span className="stat-value">Δ{high24.toFixed(2)} / Δ{low24.toFixed(2)}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">24h Vol</span>
                    <span className="stat-value">{Number(activeAsset?.last_24h_volume ?? 0).toFixed(0)}</span>
                  </div>
                </div>
              </div>

              {/* TradingView Lightweight Charts Candlestick Panel */}
              <div className="panel">
                <div className="panel-header" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: 12 }}>Price Chart (Δ)</strong>{' '}
                    <span className="small muted">Scroll to zoom · Drag to pan</span>
                  </div>
                  <div className="chart-controls-row">
                    {[20, 50, 100, 200].map((p) => {
                      const colors: Record<number, string> = { 20: '#38bdf8', 50: '#f59e0b', 100: '#c084fc', 200: '#f472b6' };
                      return (
                        <span key={p} style={{ display: 'inline-flex', gap: 2 }}>
                          <button
                            type="button"
                            className={`sma-chip ${smaOn[p] ? 'active' : ''}`}
                            onClick={() => setSmaOn((prev) => ({ ...prev, [p]: !prev[p] }))}
                          >
                            <span className="sma-dot" style={{ background: colors[p] }} />
                            SMA{p}
                          </button>
                          <button
                            type="button"
                            className={`bb-chip ${bbOn[p] ? 'active' : ''}`}
                            onClick={() => setBbOn((prev) => ({ ...prev, [p]: !prev[p] }))}
                          >
                            BB
                          </button>
                        </span>
                      );
                    })}
                    <button type="button" className="btn-mini" onClick={() => chartRef.current?.timeScale().fitContent()}>Fit</button>
                    <button type="button" className="btn-mini" onClick={() => apiDownloadCandlesCsv(selected).catch(() => {})}>Export CSV</button>
                  </div>
                </div>
                <div className="tv-chart-header">
                  <div className="tv-chart-title">
                    <span style={{ fontWeight: 700 }}>{selected}/Δ</span>
                    <span className="muted">·</span>
                    <span className="muted">{activeMeta.name}</span>
                    <span className={`tv-live-dot ${market?.paused ? 'paused' : 'live'}`} title={market?.paused ? 'Market Paused' : 'Live Market'} />
                  </div>
                  <div className="tv-chart-metrics">
                    <span className="mono" style={{ fontWeight: 700 }}>
                      Δ{midPrice.toFixed(2)}
                    </span>
                    <span className={`mono ${chgPct >= 0 ? 'up' : 'down'}`} title="Most current change">
                      {curDiff >= 0 ? '+' : '-'}Δ{Math.abs(curDiff).toFixed(2)} ({chgPct >= 0 ? '+' : ''}{chgPct.toFixed(2)}%)
                    </span>
                    <span className="muted">|</span>
                    <span className="small muted">{hoveredCandle ? 'Selected Bar:' : 'Latest Bar:'}</span>
                    <span className={`mono ${barPct >= 0 ? 'up' : 'down'}`} title="Selected bar change">
                      {barDiff >= 0 ? '+' : '-'}Δ{Math.abs(barDiff).toFixed(2)} ({barPct >= 0 ? '+' : ''}{barPct.toFixed(2)}%)
                    </span>
                    <span className="mono small muted tv-ohlc">
                      O {barOpen.toFixed(2)} · H {barHigh.toFixed(2)} · L {barLow.toFixed(2)} · C {barClose.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div ref={chartContainerRef} style={{ width: '100%', minHeight: 310 }} />
              </div>

              {/* Bottom Activity Panel */}
              <div className="panel">
                <div className="panel-header">
                  <div className="sub-tabs">
                    <button type="button" className={`sub-tab ${subTab === 'tape' ? 'active' : ''}`} onClick={() => setSubTab('tape')}>
                      Recent Trades
                    </button>
                    <button type="button" className={`sub-tab ${subTab === 'open-positions' ? 'active' : ''}`} onClick={() => setSubTab('open-positions')}>
                      Open Positions ({market?.openPositions?.length ?? 0})
                    </button>
                    <button type="button" className={`sub-tab ${subTab === 'open-orders' ? 'active' : ''}`} onClick={() => setSubTab('open-orders')}>
                      My Open Orders ({market?.openOrders?.length ?? 0})
                    </button>
                    <button type="button" className={`sub-tab ${subTab === 'my-trades' ? 'active' : ''}`} onClick={() => setSubTab('my-trades')}>
                      My Trade History
                    </button>
                  </div>
                </div>

                {subTab === 'tape' && (
                  <table>
                    <thead>
                      <tr><th>Time</th><th>Security</th><th>Side</th><th>Price (Δ)</th><th>Qty</th><th>Total (Δ)</th><th>Trader</th></tr>
                    </thead>
                    <tbody>
                      {(market?.recentTrades ?? []).slice(0, 14).map((t) => (
                        <tr key={t.id}>
                          <td className="mono muted">{t.created_at ? new Date(t.created_at).toLocaleTimeString([], { hour12: false }) : '—'}</td>
                          <td className="mono" style={{ fontWeight: 700 }}>{t.symbol}</td>
                          <td className={t.side === 'buy' ? 'up' : 'down'}>{t.side.toUpperCase()}</td>
                          <td className="mono">Δ{Number(t.unit_price_delta).toFixed(2)}</td>
                          <td className="mono">{Number(t.quantity).toFixed(2)}</td>
                          <td className="mono">Δ{Number(t.gross_delta).toFixed(2)}</td>
                          <td className="muted">{t.traderLabel}</td>
                        </tr>
                      ))}
                      {(!market?.recentTrades?.length) && (
                        <tr><td colSpan={7} className="muted">Waiting for live trades...</td></tr>
                      )}
                    </tbody>
                  </table>
                )}

                {subTab === 'open-positions' && (
                  <table>
                    <thead>
                      <tr>
                        <th>Security</th>
                        <th>Side / Lev</th>
                        <th>Qty</th>
                        <th>Entry (Δ)</th>
                        <th>Current (Δ)</th>
                        <th>Margin (Δ)</th>
                        <th>Liq. Price (Δ)</th>
                        <th>TP / SL (Δ)</th>
                        <th>Unrealized PnL</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(market?.openPositions ?? []).map((pos) => {
                        const a = market?.assets.find((x) => x.symbol === pos.symbol);
                        const spot = Number(a?.current_price ?? pos.entry_price);
                        const pnl =
                          pos.position_side === 'LONG'
                            ? (spot - Number(pos.entry_price)) * Number(pos.quantity)
                            : (Number(pos.entry_price) - spot) * Number(pos.quantity);
                        const pnlPct =
                          Number(pos.initial_margin_delta) > 0
                            ? (pnl / Number(pos.initial_margin_delta)) * 100
                            : 0;
                        return (
                          <tr key={pos.id}>
                            <td className="mono" style={{ fontWeight: 700 }}>{pos.symbol}</td>
                            <td className={pos.position_side === 'LONG' ? 'up' : 'down'}>
                              {pos.position_side} {pos.leverage}x
                            </td>
                            <td className="mono">{Number(pos.quantity).toFixed(2)}</td>
                            <td className="mono">Δ{Number(pos.entry_price).toFixed(2)}</td>
                            <td className="mono">Δ{spot.toFixed(2)}</td>
                            <td className="mono">Δ{Number(pos.initial_margin_delta).toFixed(2)}</td>
                            <td className="mono down">
                              {Number(pos.liquidation_price) > 0 ? `Δ${Number(pos.liquidation_price).toFixed(2)}` : '—'}
                            </td>
                            <td className="mono small">
                              {pos.take_profit_price ? `TP Δ${Number(pos.take_profit_price).toFixed(2)}` : '—'}
                              {' / '}
                              {pos.stop_loss_price ? `SL Δ${Number(pos.stop_loss_price).toFixed(2)}` : '—'}
                            </td>
                            <td className={`mono ${pnl >= 0 ? 'up' : 'down'}`}>
                              {pnl >= 0 ? '+' : '-'}Δ{Math.abs(pnl).toFixed(2)} ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(1)}%)
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={async () => {
                                  try {
                                    const r = await apiCloseMarginPosition(pos.id);
                                    flash('ok', `Closed ${pos.position_side} ${pos.symbol} @ Δ${r.closePrice.toFixed(2)} (PnL: ${r.realizedPnlDelta >= 0 ? '+' : ''}Δ${r.realizedPnlDelta.toFixed(2)}).`);
                                    await loadMarket();
                                  } catch (err) {
                                    flash('err', err instanceof Error ? err.message : 'Failed to close position.');
                                  }
                                }}
                              >
                                Close
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {(!market?.openPositions?.length) && (
                        <tr><td colSpan={10} className="muted">No open leveraged or TP/SL positions.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}

                {subTab === 'open-orders' && (
                  <table>
                    <thead>
                      <tr><th>Order #</th><th>Security</th><th>Side</th><th>Limit (Δ)</th><th>Remaining</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {(market?.openOrders ?? []).map((o) => (
                        <tr key={o.id}>
                          <td className="mono">#{o.numeric_order_id}</td>
                          <td className="mono">{o.symbol}</td>
                          <td className={o.side === 'BUY' ? 'up' : 'down'}>{o.side}</td>
                          <td className="mono">Δ{Number(o.price).toFixed(2)}</td>
                          <td className="mono">{Number(o.remaining).toFixed(2)} / {Number(o.quantity).toFixed(2)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={async () => {
                                try {
                                  await apiCancelExchangeOrder(o.numeric_order_id);
                                  flash('ok', `Cancelled order #${o.numeric_order_id}.`);
                                  await loadMarket();
                                } catch (err) {
                                  flash('err', err instanceof Error ? err.message : 'Failed to cancel order.');
                                }
                              }}
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(!market?.openOrders?.length) && (
                        <tr><td colSpan={6} className="muted">No open limit orders.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}

                {subTab === 'my-trades' && (
                  <table>
                    <thead>
                      <tr><th>Security</th><th>Type</th><th>Side</th><th>Price (Δ)</th><th>Qty</th><th>Entry Tax (Δ)</th><th>Fee</th></tr>
                    </thead>
                    <tbody>
                      {(market?.myTrades ?? []).map((t) => (
                        <tr key={t.id}>
                          <td className="mono">{t.symbol}</td>
                          <td>
                            <span className={`badge ${t.event_type === 'LIQUIDATION' ? 'down' : ''}`}>
                              {t.event_type ?? 'TRADE'}
                            </span>
                          </td>
                          <td className={t.side === 'buy' ? 'up' : 'down'}>{t.side.toUpperCase()}</td>
                          <td className="mono">Δ{Number(t.unit_price_delta).toFixed(2)}</td>
                          <td className="mono">{Number(t.quantity).toFixed(2)}</td>
                          <td className="mono">Δ{Number(t.entry_tax_delta).toFixed(2)}</td>
                          <td className="mono">{Number(t.protocol_fee_amount).toFixed(4)} {t.protocol_fee_symbol}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Right Column: Transparent Level-2 ±5% Order Book + Order Ticket */}
            <div className="right-col">
              <div className="panel">
                <div className="panel-header">
                  <h3>Order Book (±5%)</h3>
                  <span className="badge badge-band">Live Orders</span>
                </div>
                <div className="ob-columns">
                  <span>Price (Δ)</span>
                  <span>Qty</span>
                  <span>Total (Δ)</span>
                  <span>vs Mid</span>
                </div>
                <div>
                  {[...(book?.asks ?? [])].slice(0, 8).reverse().map((row) => (
                    <div
                      key={`ask-${row.orderId}`}
                      className="ob-row"
                      onClick={() => { setOrderType('LIMIT'); setLimitPrice(row.price.toFixed(2)); }}
                    >
                      <div className="ob-bar ask" style={{ width: `${Math.min(100, (row.remaining / maxAskSize) * 100)}%` }} />
                      <span className="down">Δ{row.price.toFixed(2)}</span>
                      <span>{row.remaining}</span>
                      <span>{row.totalDelta.toFixed(0)}</span>
                      <span className="muted">+{row.pctFromPrice.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
                <div className="ob-spread-bar">
                  <span>Current: <strong>Δ{midPrice.toFixed(2)}</strong></span>
                  <span className="small muted">Spread: {spreadPct}%</span>
                </div>
                <div>
                  {(book?.bids ?? []).slice(0, 8).map((row) => (
                    <div
                      key={`bid-${row.orderId}`}
                      className="ob-row"
                      onClick={() => { setOrderType('LIMIT'); setLimitPrice(row.price.toFixed(2)); }}
                    >
                      <div className="ob-bar bid" style={{ width: `${Math.min(100, (row.remaining / maxBidSize) * 100)}%` }} />
                      <span className="up">Δ{row.price.toFixed(2)}</span>
                      <span>{row.remaining}</span>
                      <span>{row.totalDelta.toFixed(0)}</span>
                      <span className="muted">{row.pctFromPrice.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Order Entry Ticket */}
              <div className="panel">
                <div className="panel-header">
                  <h3>Order Ticket</h3>
                  {!marginEnabled ? (
                    <button
                      type="button"
                      className="btn-mini"
                      style={{ borderColor: 'var(--amber)', color: '#fbbf24' }}
                      onClick={() => setShowMarginModal(true)}
                    >
                      Want to increase your returns?
                    </button>
                  ) : (
                    <span className="badge" style={{ borderColor: 'rgba(22,199,132,0.45)', color: '#6ee7b7', background: 'rgba(22,199,132,0.12)' }}>
                      Margin Enabled
                    </span>
                  )}
                </div>

                {marginEnabled && (
                  <div style={{ padding: '8px 10px 0', display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className={`btn-chip ${orderUiMode === 'spot' ? 'active' : ''}`}
                      style={{ flex: 1, padding: '6px 8px' }}
                      onClick={() => setOrderUiMode('spot')}
                    >
                      Spot (Buy / Sell)
                    </button>
                    <button
                      type="button"
                      className={`btn-chip ${orderUiMode === 'margin' ? 'active' : ''}`}
                      style={{ flex: 1, padding: '6px 8px' }}
                      onClick={() => setOrderUiMode('margin')}
                    >
                      Margin (Long / Short)
                    </button>
                  </div>
                )}

                {!inMarginUi ? (
                  <div className="ticket-sides">
                    <button
                      type="button"
                      className={`side-btn ${side === 'BUY' ? 'active buy' : ''}`}
                      onClick={() => setSide('BUY')}
                    >
                      Buy {selected}
                    </button>
                    <button
                      type="button"
                      className={`side-btn ${side === 'SELL' ? 'active sell' : ''}`}
                      onClick={() => setSide('SELL')}
                    >
                      Sell {selected}
                    </button>
                  </div>
                ) : (
                  <div className="ticket-sides">
                    <button
                      type="button"
                      className={`side-btn ${marginSide === 'LONG' ? 'active buy' : ''}`}
                      onClick={() => setMarginSide('LONG')}
                    >
                      Long {selected}
                    </button>
                    <button
                      type="button"
                      className={`side-btn ${marginSide === 'SHORT' ? 'active sell' : ''}`}
                      onClick={() => setMarginSide('SHORT')}
                    >
                      Short {selected}
                    </button>
                  </div>
                )}

                <form className="ticket-form" onSubmit={handleSubmitOrder}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="small muted">Order Type</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button type="button" className={`btn-chip ${orderType === 'MARKET' ? 'active' : ''}`} onClick={() => setOrderType('MARKET')}>MARKET</button>
                      <button type="button" className={`btn-chip ${orderType === 'LIMIT' ? 'active' : ''}`} onClick={() => setOrderType('LIMIT')}>LIMIT</button>
                    </div>
                  </div>

                  {inMarginUi && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                        <span>Leverage</span>
                        <span className="mono">{leverage}x (Separate Margin)</span>
                      </div>
                      <div className="quick-pcts" style={{ marginTop: 0 }}>
                        {[1, 2, 3, 4, 5].map((lev) => (
                          <button
                            key={lev}
                            type="button"
                            className={`btn-chip ${leverage === lev ? 'active' : ''}`}
                            style={{ flex: 1 }}
                            onClick={() => setLeverage(lev)}
                          >
                            {lev}x
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {orderType === 'LIMIT' && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                        <span>Limit Price (Δ)</span>
                        <span className="muted">±5% Price Limit</span>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        style={{ width: '100%' }}
                        value={limitPrice}
                        onChange={(e) => setLimitPrice(e.target.value)}
                        required
                      />
                      <div className="quick-pcts">
                        {[-5, -2, 0, 2, 5].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            className="btn-mini"
                            onClick={() => setLimitPrice((midPrice * (1 + pct / 100)).toFixed(2))}
                          >
                            {pct === 0 ? 'Mid' : `${pct > 0 ? '+' : ''}${pct}%`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                      <span>Quantity ({selected})</span>
                      <span className="muted">
                        Avail: {!inMarginUi && side === 'SELL' ? (market?.balances[selected]?.balance ?? 0).toFixed(2) : `Δ${(market?.balances.DELTA?.balance ?? 0).toFixed(2)}`}
                      </span>
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      style={{ width: '100%' }}
                      value={qty}
                      onChange={(e) => setQty(Math.max(0.1, Number(e.target.value)))}
                      required
                    />
                  </div>

                  {tpSlActive && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <div>
                        <label className="small muted" style={{ display: 'block', marginBottom: 3 }}>
                          Take Profit (Δ)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder={isShortMode ? `< ${priceForEst.toFixed(2)}` : `> ${priceForEst.toFixed(2)}`}
                          style={{ width: '100%' }}
                          value={tpPrice}
                          onChange={(e) => setTpPrice(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="small muted" style={{ display: 'block', marginBottom: 3 }}>
                          Stop Loss (Δ)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder={isShortMode ? `> ${priceForEst.toFixed(2)}` : `< ${priceForEst.toFixed(2)}`}
                          style={{ width: '100%' }}
                          value={slPrice}
                          onChange={(e) => setSlPrice(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {tpSlError && (
                    <div className="small down" style={{ fontWeight: 600 }}>
                      {tpSlError}
                    </div>
                  )}

                  <div className="ticket-summary">
                    <div className="summary-line">
                      <span className="muted">Order Value</span>
                      <strong className="mono">Δ{estGross.toFixed(2)}</strong>
                    </div>
                    {inMarginUi && (
                      <div className="summary-line">
                        <span className="muted">Initial Margin ({effectiveLeverage}x)</span>
                        <strong className="mono">Δ{estInitialMargin.toFixed(2)}</strong>
                      </div>
                    )}
                    {estLiqPrice !== null && (
                      <div className="summary-line">
                        <span className="muted">Est. Liquidation Price</span>
                        <strong className="mono down">Δ{estLiqPrice.toFixed(2)}</strong>
                      </div>
                    )}
                    {estProfitDelta !== null && estProfitPct !== null && (
                      <div className="summary-line">
                        <span className="muted">Est. Profit (TP)</span>
                        <strong className="mono up">+Δ{estProfitDelta.toFixed(2)} (+{estProfitPct.toFixed(1)}%)</strong>
                      </div>
                    )}
                    {estLossDelta !== null && estLossPct !== null && (
                      <div className="summary-line">
                        <span className="muted">Est. Loss (SL)</span>
                        <strong className="mono down">-Δ{estLossDelta.toFixed(2)} (-{estLossPct.toFixed(1)}%)</strong>
                      </div>
                    )}
                    <div className="summary-line">
                      <span className="muted">Entry Tax</span>
                      <strong className="mono">{isMetal || effectiveSide === 'SELL' ? '0% (Δ0.00)' : `1% (Δ${estTax.toFixed(2)})`}</strong>
                    </div>
                  </div>

                  <button type="submit" className={(!inMarginUi && side === 'BUY') || (inMarginUi && marginSide === 'LONG') ? 'btn-buy' : 'btn-sell'}>
                    {inMarginUi
                      ? `Open ${orderType} ${effectiveLeverage}x ${marginSide} ${selected}`
                      : `Place ${orderType} ${side} ${selected}`}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* PORTFOLIO VIEW */}
        {exchangeViewMode === 'full' && navTab === 'portfolio' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div className="panel" style={{ padding: 16 }}>
                <div className="stat-label">Total Portfolio Value</div>
                <div className="price-big mono up" style={{ marginTop: 4 }}>Δ{navValue.toFixed(2)}</div>
              </div>
              <div className="panel" style={{ padding: 16 }}>
                <div className="stat-label">Available Cash (Δ)</div>
                <div className="price-big mono" style={{ marginTop: 4 }}>Δ{(market?.balances.DELTA?.balance ?? 0).toFixed(2)}</div>
              </div>
              <div className="panel" style={{ padding: 16 }}>
                <div className="stat-label">Open Orders</div>
                <div className="price-big mono" style={{ marginTop: 4 }}>{market?.openOrders?.length ?? 0}</div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header"><h3>Holdings Across All 6 Securities</h3></div>
              <table>
                <thead>
                  <tr>
                    <th>Security</th>
                    <th>Type</th>
                    <th>Available</th>
                    <th>Staked</th>
                    <th>Reserved</th>
                    <th>Avg Entry (Δ)</th>
                    <th>Current Price (Δ)</th>
                    <th>vs Entry</th>
                    <th>Value (Δ)</th>
                  </tr>
                </thead>
                <tbody>
                  {SECURITIES.map((s) => {
                    const a = market?.assets.find((x) => x.symbol === s.symbol);
                    const b = market?.balances[s.symbol];
                    const totalUnits = (b?.balance ?? 0) + (b?.stakedBalance ?? 0) + (b?.escrowedBalance ?? 0);
                    const spotPrice = Number(a?.current_price ?? 0);
                    const avgEntry = market?.avgEntryPrices?.[s.symbol];
                    const hasEntry = totalUnits > 0 && avgEntry !== undefined && avgEntry > 0;
                    const entryDiff = hasEntry ? spotPrice - avgEntry : 0;
                    const entryPct = hasEntry ? (entryDiff / avgEntry) * 100 : 0;
                    return (
                      <tr key={s.symbol}>
                        <td className="mono" style={{ fontWeight: 700 }}>{s.symbol}</td>
                        <td className="muted">{s.category}</td>
                        <td className="mono">{(b?.balance ?? 0).toFixed(2)}</td>
                        <td className="mono">{(b?.stakedBalance ?? 0).toFixed(2)}</td>
                        <td className="mono">{(b?.escrowedBalance ?? 0).toFixed(2)}</td>
                        <td className="mono">{hasEntry ? `Δ${avgEntry.toFixed(2)}` : '—'}</td>
                        <td className="mono">Δ{spotPrice.toFixed(2)}</td>
                        <td className={`mono ${hasEntry ? (entryDiff >= 0 ? 'up' : 'down') : 'muted'}`}>
                          {hasEntry
                            ? `${entryDiff >= 0 ? '+' : '-'}Δ${Math.abs(entryDiff).toFixed(2)} (${entryPct >= 0 ? '+' : ''}${entryPct.toFixed(2)}%)`
                            : '—'}
                        </td>
                        <td className="mono up" style={{ fontWeight: 700 }}>Δ{(totalUnits * spotPrice).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h3>Pending Limit Orders ({market?.openOrders?.length ?? 0})</h3>
                <span className="small muted">Waiting to Fill</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Security</th>
                    <th>Side</th>
                    <th>Limit (Δ)</th>
                    <th>Current (Δ)</th>
                    <th>Remaining / Qty</th>
                    <th>Total (Δ)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(market?.openOrders ?? []).map((o) => {
                    const a = market?.assets.find((x) => x.symbol === o.symbol);
                    const spot = Number(a?.current_price ?? 0);
                    return (
                      <tr key={o.id}>
                        <td className="mono">#{o.numeric_order_id}</td>
                        <td className="mono" style={{ fontWeight: 700 }}>{o.symbol}</td>
                        <td className={o.side === 'BUY' ? 'up' : 'down'}>{o.side}</td>
                        <td className="mono">Δ{Number(o.price).toFixed(2)}</td>
                        <td className="mono">Δ{spot.toFixed(2)}</td>
                        <td className="mono">{Number(o.remaining).toFixed(2)} / {Number(o.quantity).toFixed(2)}</td>
                        <td className="mono">Δ{(Number(o.price) * Number(o.remaining)).toFixed(2)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={async () => {
                              try {
                                await apiCancelExchangeOrder(o.numeric_order_id);
                                flash('ok', `Cancelled order #${o.numeric_order_id}.`);
                                await loadMarket();
                              } catch (err) {
                                flash('err', err instanceof Error ? err.message : 'Failed to cancel order.');
                              }
                            }}
                          >
                            Cancel
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {(!market?.openOrders?.length) && (
                    <tr><td colSpan={8} className="muted">No pending limit orders.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VAULT & STAKING VIEW */}
        {exchangeViewMode === 'full' && navTab === 'vault' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
            <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <ArrowRightLeft className="w-4 h-4" /> National Reserve Bank Bridge
              </h3>
              <p className="small muted" style={{ margin: 0 }}>
                Your earned and granted Delta (Δ) is automatically available here and across your account. Use this bridge to move Bronze, Silver, and Gold 1:1 between your bank and the exchange.
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <select value={bridgeAsset} onChange={(e) => setBridgeAsset(e.target.value)} style={{ flex: 1 }}>
                  {['BRONZE', 'SILVER', 'GOLD'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" min={1} value={bridgeAmt} onChange={(e) => setBridgeAmt(Math.max(1, Number(e.target.value)))} style={{ width: 90 }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button type="button" className="btn-buy" onClick={async () => { try { await apiBridgeBankMetal(NATIONAL_BANK_ID, bridgeAsset, bridgeAmt, 'TO_EXCHANGE'); flash('ok', 'Moved to Exchange.'); await loadMarket(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }}>To Exchange</button>
                <button type="button" className="btn-ghost" onClick={async () => { try { await apiBridgeBankMetal(NATIONAL_BANK_ID, bridgeAsset, bridgeAmt, 'TO_BANK'); flash('ok', 'Moved to Bank.'); await loadMarket(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }}>To Bank</button>
              </div>
            </div>

            <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Shield className="w-4 h-4" /> PRV Private Transfer
                </h3>
                {market && (
                  <span className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {market.prvQuote.currentTransferFeePct.toFixed(2)}%
                    {market.prvQuote.trend30m === 'increasing' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  </span>
                )}
              </div>
              <input type="text" value={prvRecipient} onChange={(e) => setPrvRecipient(e.target.value)} placeholder="Recipient Account #" />
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="number" min={0.1} step="0.5" value={prvAmount} onChange={(e) => setPrvAmount(Math.max(0.1, Number(e.target.value)))} style={{ width: 90 }} />
                <select value={prvMode} onChange={(e) => setPrvMode(e.target.value as 'market' | 'custom')} style={{ flex: 1 }}>
                  <option value="market">Instant (Market Rate)</option>
                  <option value="custom">Custom Max Fee (4–8%)</option>
                </select>
              </div>
              {prvMode === 'custom' && (
                <input type="number" min={4} max={8} step="0.2" value={prvMaxFee} onChange={(e) => setPrvMaxFee(Number(e.target.value))} />
              )}
              <button type="button" className="btn-buy" onClick={() => handlePrvSend(false)}>Send PRV Privately</button>
            </div>

            <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lock className="w-4 h-4" /> OHM Staking &amp; ELM Pay
              </h3>
              <div className="small muted">
                OHM Available: <strong>{(market?.balances.OHM?.balance ?? 0).toFixed(2)}</strong> • Staked: <strong>{(market?.balances.OHM?.stakedBalance ?? 0).toFixed(2)}</strong>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="number" min={0.1} value={ohmAmt} onChange={(e) => setOhmAmt(Math.max(0.1, Number(e.target.value)))} style={{ width: 80 }} />
                <button type="button" className="btn-buy" onClick={async () => { try { await apiStakeOhm(ohmAmt); flash('ok', 'Staked OHM.'); await loadMarket(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }}>Stake</button>
                <button type="button" className="btn-ghost" onClick={async () => { try { await apiUnstakeOhm(ohmAmt); flash('ok', 'Unstaking started (48h wait).'); await loadMarket(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }}>Unstake</button>
              </div>
              <div className="small muted" style={{ borderTop: '1px solid #242b3d', paddingTop: 8 }}>
                ELM Balance: <strong>{(market?.balances.ELM?.balance ?? 0).toFixed(2)}</strong> (0.50%/day avg-balance yield)
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="number" min={0.5} value={elmAmt} onChange={(e) => setElmAmt(Math.max(0.5, Number(e.target.value)))} style={{ width: 70 }} />
                <input type="text" value={elmItem} onChange={(e) => setElmItem(e.target.value)} style={{ flex: 1 }} />
                <button type="button" className="btn-ghost" onClick={async () => { try { const r = await apiElmMerchantPay(elmAmt, elmItem); flash('ok', `Paid ${r.paid} ELM (burn: ${r.burned}).`); await loadMarket(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }}>Pay</button>
              </div>
            </div>
          </div>
        )}

        {showMarginModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}>
            <div className="panel" style={{ maxWidth: 480, width: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Want to Increase Your Returns? (Margin &amp; Leverage)</h3>
              <div className="small" style={{ display: 'flex', flexDirection: 'column', gap: 8, lineHeight: 1.5 }}>
                <p style={{ margin: 0 }}>
                  <strong>1. Long vs. Short:</strong> Going <em>Long</em> means buying because you think the price will go up. Going <em>Short</em> means borrowing an asset to sell it now and buying it back later—so you make money if the price drops.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>2. Leverage (up to 5x):</strong> Leverage lets you put down a smaller cash deposit (called <em>margin</em>) to control a much bigger trade. With 5x leverage, Δ100 of your cash controls a Δ500 position.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>3. The Risk:</strong> Leverage multiplies <em>both</em> your gains and your losses. At 5x leverage, a 10% price move means a 50% gain or a 50% loss. If your losses reach 95% of your deposit, your position is <strong>automatically liquidated</strong> (closed) to prevent you from owing more than you put in.
                </p>
              </div>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, cursor: 'pointer', padding: '8px 10px', borderRadius: 6, background: '#0b0e14', border: '1px solid var(--border)' }}>
                <input
                  type="checkbox"
                  checked={marginAckChecked}
                  onChange={(e) => setMarginAckChecked(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I understand that leverage magnifies both gains and losses, and that my position can be automatically liquidated if the price moves against me.
                </span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => { setShowMarginModal(false); setMarginAckChecked(false); }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-buy"
                  style={{ width: 'auto', padding: '6px 14px', opacity: marginAckChecked ? 1 : 0.5 }}
                  disabled={!marginAckChecked || marginOptInBusy}
                  onClick={handleAcceptMargin}
                >
                  {marginOptInBusy ? 'Enabling...' : 'Accept & Enable Margin'}
                </button>
              </div>
            </div>
          </div>
        )}

        {prvConfirmModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
            <div className="panel" style={{ maxWidth: 400, width: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0 }}>Confirm Queued PRV Transfer</h3>
              <p className="small muted" style={{ margin: 0 }}>
                Estimated wait for fee ≤ {prvMaxFee}%: <strong>{prvConfirmModal.minMinutes}–{prvConfirmModal.maxMinutes} minutes</strong>. Reserve these funds and send automatically when the fee drops?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-ghost" onClick={() => setPrvConfirmModal(null)}>Cancel</button>
                <button type="button" className="btn-buy" style={{ width: 'auto', padding: '6px 14px' }} onClick={() => handlePrvSend(true)}>Confirm &amp; Queue</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
