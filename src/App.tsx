/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  RefreshCcw,
  Plus,
  X,
  TrendingUp,
  Clock,
  Activity,
  Zap,
  BarChart3,
  Search,
  RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ──────────────────────────────────────────────────────────────
// Types & Constants
// ──────────────────────────────────────────────────────────────
type Period = '8H' | '1D' | '1Y';

const EXCHANGES = ['Binance', 'OKX', 'Bybit', 'Bitget', 'Backpack', 'Hyperliquid'];
const MULTI_PAIR_COINS = ['BTC', 'ETH', 'SOL'];
const PERIOD_MULT: Record<Period, number> = { '8H': 1, '1D': 3, '1Y': 1095 };
const AUTO_REFRESH_SEC = 10;

const DEFAULT_COINS = ['BTC', 'ETH', 'SOL', 'HYPE', 'XRP', 'DOGE', 'ADA', 'BNB'];

const ALL_PRESET_COINS = [
  'BTC', 'ETH', 'SOL', 'HYPE', 'XRP', 'DOGE', 'ADA', 'BNB',
  'PAXG', 'XAUT', 'AAVE', 'SUI', 'TAO', 'UNI', 'DOT', 'LIT',
];

// ── localStorage helpers ──
const LS_KEYS = { coins: 'frt_coins', exchanges: 'frt_exchanges', period: 'frt_period' } as const;

function loadCoins(): string[] {
  try { const v = localStorage.getItem(LS_KEYS.coins); return v ? JSON.parse(v) : DEFAULT_COINS; }
  catch { return DEFAULT_COINS; }
}
function loadExchanges(): Set<string> {
  try { const v = localStorage.getItem(LS_KEYS.exchanges); return v ? new Set(JSON.parse(v)) : new Set(EXCHANGES); }
  catch { return new Set(EXCHANGES); }
}
function loadPeriod(): Period {
  try { const v = localStorage.getItem(LS_KEYS.period); return (['8H','1D','1Y'] as Period[]).includes(v as Period) ? v as Period : '1Y'; }
  catch { return '1Y'; }
}

interface RateData {
  [coin: string]: {
    Exchanges: {
      [exchange: string]: {
        USDT: number | string | null;
        USDC: number | string | null;
        USD?: number | string | null;
      };
    };
  };
}

interface ApiResponse {
  status: string;
  data: RateData;
  message?: string;
  cached?: boolean;
  age?: number;
}

// ──────────────────────────────────────────────────────────────
// Coin Icon Mapping
// ──────────────────────────────────────────────────────────────
const ICON_MAP: Record<string, string> = {
  BTC: 'https://assets.coingecko.com/coins/images/1/standard/bitcoin.png',
  ETH: 'https://assets.coingecko.com/coins/images/279/standard/ethereum.png',
  SOL: 'https://assets.coingecko.com/coins/images/4128/standard/solana.png',
  HYPE: 'https://assets.coingecko.com/coins/images/50882/standard/hyperliquid.jpg',
  PAXG: 'https://assets.coingecko.com/coins/images/9519/small/paxg.PNG',
  XAUT: 'https://assets.coingecko.com/coins/images/10481/standard/Tether_Gold.png',
  BNB: 'https://assets.coingecko.com/coins/images/825/standard/bnb-icon2_2x.png',
  XRP: 'https://assets.coingecko.com/coins/images/44/standard/xrp-symbol-white-128.png',
  AAVE: 'https://assets.coingecko.com/coins/images/12645/standard/aave-token-round.png',
  DOGE: 'https://assets.coingecko.com/coins/images/5/standard/dogecoin.png',
  ADA: 'https://assets.coingecko.com/coins/images/975/standard/cardano.png',
  SUI: 'https://assets.coingecko.com/coins/images/26375/standard/sui_asset.jpeg',
  TAO: 'https://assets.coingecko.com/coins/images/28452/standard/ARUsPeNQ_400x400.jpeg',
  UNI: 'https://assets.coingecko.com/coins/images/12504/standard/uni.jpg',
  DOT: 'https://assets.coingecko.com/coins/images/12171/standard/polkadot.png',
  LIT: 'https://assets.coingecko.com/coins/images/71121/standard/lighter.png',
  AVAX: 'https://assets.coingecko.com/coins/images/12559/standard/Avalanche_Circle_RedWhite_Trans.png',
  LINK: 'https://assets.coingecko.com/coins/images/877/standard/chainlink-new-logo.png',
  PEPE: 'https://assets.coingecko.com/coins/images/29850/standard/pepe-token.png',
  ARB: 'https://assets.coingecko.com/coins/images/16547/standard/arbitrum.png',
  OP: 'https://assets.coingecko.com/coins/images/25244/standard/Optimism.png',
  NEAR: 'https://assets.coingecko.com/coins/images/10365/standard/near.png',
  TIA: 'https://assets.coingecko.com/coins/images/31967/standard/celestia.png',
  SEI: 'https://assets.coingecko.com/coins/images/28205/standard/sei.png',
  APT: 'https://assets.coingecko.com/coins/images/26455/standard/aptos_round.png',
  INJ: 'https://assets.coingecko.com/coins/images/12882/standard/Secondary_Symbol.png',
  RENDER: 'https://assets.coingecko.com/coins/images/11636/standard/rndr.png',
  SHIB: 'https://assets.coingecko.com/coins/images/11939/standard/shiba.png',
  WIF: 'https://assets.coingecko.com/coins/images/33566/standard/dogwifhat.png',
  BONK: 'https://assets.coingecko.com/coins/images/28600/standard/bonk.jpg',
  FLOKI: 'https://assets.coingecko.com/coins/images/16746/standard/FLOKI.png',
  MATIC: 'https://assets.coingecko.com/coins/images/4713/standard/polygon.png',
  POL: 'https://assets.coingecko.com/coins/images/4713/standard/polygon.png',
  TON: 'https://assets.coingecko.com/coins/images/17980/standard/ton_symbol.png',
  TRX: 'https://assets.coingecko.com/coins/images/1094/standard/tron-logo.png',
  LTC: 'https://assets.coingecko.com/coins/images/2/standard/litecoin.png',
  BCH: 'https://assets.coingecko.com/coins/images/780/standard/bitcoin-cash-circle.png',
  ATOM: 'https://assets.coingecko.com/coins/images/1481/standard/cosmos_hub.png',
  FET: 'https://assets.coingecko.com/coins/images/5681/standard/Fetch.jpg',
  ENA: 'https://assets.coingecko.com/coins/images/36530/standard/ethena.png',
  W: 'https://assets.coingecko.com/coins/images/35778/standard/wormhole.png',
  BLUR: 'https://assets.coingecko.com/coins/images/28453/standard/blur.png',
  STRK: 'https://assets.coingecko.com/coins/images/35345/standard/starknet.png',
};

/**
 * Smart CoinIcon component with automatic multi-tier CDN fallback & error handling.
 * Automatically attempts:
 * 1. ICON_MAP explicitly configured URLs
 * 2. CoinCap CDN
 * 3. SpotHQ CryptoIcons CDN
 * 4. LiveCoinWatch CDN
 * 5. Text fallback badge (e.g. "LI")
 */
function CoinIcon({ symbol, className = 'w-6 h-6 rounded-full' }: { symbol: string; className?: string }) {
  const [errorIndex, setErrorIndex] = useState(0);
  const uppercaseSymbol = symbol.toUpperCase();
  const lowerSymbol = symbol.toLowerCase();

  const sources = [
    ICON_MAP[uppercaseSymbol],
    `https://assets.coincap.io/assets/icons/${lowerSymbol}@2x.png`,
    `https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/${lowerSymbol}.png`,
    `https://lcw.nyc3.cdn.digitaloceanspaces.com/digitalassets/icons/currencies/32x32/${lowerSymbol}.png`,
  ].filter(Boolean) as string[];

  const currentSrc = sources[errorIndex];

  if (!currentSrc || errorIndex >= sources.length) {
    return (
      <div
        className={`${className} flex items-center justify-center font-extrabold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--color-cyan)] text-[10px] uppercase shadow-sm shrink-0`}
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {symbol.slice(0, 2)}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={symbol}
      className={`${className} shrink-0 object-cover`}
      onError={() => setErrorIndex(prev => prev + 1)}
      referrerPolicy="no-referrer"
    />
  );
}

// ──────────────────────────────────────────────────────────────
// Sub-Components
// ──────────────────────────────────────────────────────────────

/** Floating neon particle background canvas with vibrant constellation lines & glow. */
function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Significantly increased particle count (up to 160 particles)
    const count = Math.min(Math.floor(window.innerWidth / 10), 160);
    const colorChoices = [
      { color: 'rgba(0, 212, 255,', shadow: '#00d4ff' }, // Cyan
      { color: 'rgba(0, 255, 136,', shadow: '#00ff88' }, // Neon Green
      { color: 'rgba(168, 85, 247,', shadow: '#a855f7' }, // Purple Glow
    ];

    const particles = Array.from({ length: count }, () => {
      const choice = colorChoices[Math.floor(Math.random() * colorChoices.length)];
      return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.75,
        vy: (Math.random() - 0.5) * 0.75,
        radius: Math.random() * 2.8 + 1.2,
        color: choice.color,
        shadow: choice.shadow,
        alpha: Math.random() * 0.5 + 0.35,
        pulseSpeed: Math.random() * 0.03 + 0.01,
        pulseOffset: Math.random() * Math.PI * 2,
      };
    });

    let step = 0;

    const draw = () => {
      step += 0.02;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw constellation connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 150) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            const opacity = (1 - dist / 150) * 0.28;
            ctx.strokeStyle = `rgba(0, 212, 255, ${opacity})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      }

      // Draw glowing particles
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        // Pulsing radius & opacity effect
        const pulse = Math.sin(step * p.pulseSpeed + p.pulseOffset) * 0.4;
        const currentRadius = Math.max(0.5, p.radius + pulse);
        const currentAlpha = Math.min(0.85, Math.max(0.2, p.alpha + pulse * 0.2));

        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color} ${currentAlpha})`;
        ctx.shadowBlur = 18;
        ctx.shadowColor = p.shadow;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 opacity-100"
    />
  );
}

/** SVG ring that visualises the auto-refresh countdown. */
function CountdownRing({ seconds, total }: { seconds: number; total: number }) {
  const R = 14;
  const C = 2 * Math.PI * R;           // ≈ 87.96
  const offset = C - (seconds / total) * C;

  return (
    <svg width="38" height="38" className="countdown-ring" aria-label={`Next refresh in ${seconds}s`}>
      <circle className="track" cx="19" cy="19" r={R} />
      <circle
        className="progress"
        cx="19" cy="19" r={R}
        strokeDasharray={C}
        strokeDashoffset={offset}
      />
      <text
        x="19" y="19"
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-primary)"
        fontSize="10"
        fontWeight="700"
        fontFamily="var(--font-mono)"
        style={{ transform: 'rotate(90deg)', transformOrigin: '19px 19px' }}
      >
        {seconds}
      </text>
    </svg>
  );
}

/** Glowing stat card with animated gradient border. */
function StatCard({
  icon, label, value, subtitle, accent = 'cyan',
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtitle?: string;
  accent?: 'cyan' | 'green' | 'purple';
}) {
  const gradients: Record<string, string> = {
    cyan:   'from-[#00d4ff] to-[#0088cc]',
    green:  'from-[#00ff88] to-[#00cc6a]',
    purple: 'from-[#a855f7] to-[#7c3aed]',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="gradient-border rounded-2xl p-[1px] overflow-hidden"
    >
      <div className="glass rounded-2xl p-5 h-full">
        <div className="flex items-center gap-3 mb-3">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradients[accent]} flex items-center justify-center shadow-lg`}>
            {icon}
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--text-secondary)]">
            {label}
          </span>
        </div>
        <div className="text-2xl font-extrabold tracking-tight" style={{ fontFamily: 'var(--font-mono)' }}>
          {value}
        </div>
        {subtitle && (
          <span className="text-[10px] font-semibold text-[var(--text-secondary)] mt-1 block">
            {subtitle}
          </span>
        )}
      </div>
    </motion.div>
  );
}

// ──────────────────────────────────────────────────────────────
// Main App
// ──────────────────────────────────────────────────────────────
export default function App() {
  // ── State (initialised from localStorage) ──────────────────
  const [coins, setCoins]                   = useState<string[]>(loadCoins);
  const [activeExchanges, setActiveExchanges] = useState<Set<string>>(loadExchanges);
  const [period, setPeriod]                 = useState<Period>(loadPeriod);
  const [data, setData]                     = useState<RateData>({});
  const [lastUpdate, setLastUpdate]         = useState('');
  const [isFetching, setIsFetching]         = useState(false);
  const [timer, setTimer]                   = useState(AUTO_REFRESH_SEC);
  const [newCoin, setNewCoin]               = useState('');

  // ── Persist selections to localStorage ─────────────────────
  useEffect(() => { localStorage.setItem(LS_KEYS.coins, JSON.stringify(coins)); }, [coins]);
  useEffect(() => { localStorage.setItem(LS_KEYS.exchanges, JSON.stringify([...activeExchanges])); }, [activeExchanges]);
  useEffect(() => { localStorage.setItem(LS_KEYS.period, period); }, [period]);

  // ── Data Fetching ──────────────────────────────────────────
  const fetchRates = useCallback(async (overrideCoins?: string[]) => {
    const targetCoins = overrideCoins || coins;
    if (targetCoins.length === 0) return;

    setIsFetching(true);
    try {
      const response = await fetch(`/api/funding?assets=${targetCoins.join(',')}`);

      let result: ApiResponse;
      const ct = response.headers.get('content-type');
      if (ct && ct.includes('application/json')) {
        result = await response.json();
      } else {
        const text = await response.text();
        console.error('Non-JSON response:', text);
        throw new Error(`Expected JSON but received ${ct || 'text'}.`);
      }

      if (!response.ok) throw new Error(result.message || `HTTP ${response.status}`);

      if (result.status === 'success') {
        setData(result.data);
        setLastUpdate(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setLastUpdate('Error – see console');
    } finally {
      setIsFetching(false);
      setTimer(AUTO_REFRESH_SEC);
    }
  }, [coins]);

  /* initial fetch */
  useEffect(() => { fetchRates(); }, []);

  /* auto-refresh timer */
  useEffect(() => {
    const id = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { fetchRates(); return AUTO_REFRESH_SEC; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [fetchRates]);

  // ── Actions ────────────────────────────────────────────────
  const toggleExchange = (ex: string) => {
    const next = new Set(activeExchanges);
    next.has(ex) ? next.delete(ex) : next.add(ex);
    setActiveExchanges(next);
  };

  const addCoin = () => {
    const c = newCoin.trim().toUpperCase();
    if (c && !coins.includes(c)) {
      const updated = [...coins, c];
      setCoins(updated);
      setNewCoin('');
      fetchRates(updated); // Immediate fetch for newly added coin!
    }
  };

  const toggleCoin = (c: string) => {
    if (coins.includes(c)) {
      setCoins(prev => prev.filter(i => i !== c));
    } else {
      const updated = [...coins, c];
      setCoins(updated);
      fetchRates(updated); // Immediate fetch when enabling a preset coin!
    }
  };

  const removeCoin = (c: string) => setCoins(coins.filter(i => i !== c));

  // Coins added by user that aren't in the preset list
  const customCoins = useMemo(() => coins.filter(c => !ALL_PRESET_COINS.includes(c)), [coins]);

  // ── Helpers ────────────────────────────────────────────────
  const toNum = (v: number | string | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return isNaN(n) ? null : n;
  };

  const fmtRate = (v: number | string | null | undefined) => {
    const n = toNum(v);
    if (n === null) return null;
    const calc = n * PERIOD_MULT[period];
    return {
      text: `${calc >= 0 ? '+' : '-'}${Math.abs(calc).toFixed(period === '1Y' ? 2 : 4)}%`,
      positive: calc >= 0,
      value: calc,
    };
  };

  const visibleExchanges = useMemo(
    () => EXCHANGES.filter(ex => activeExchanges.has(ex)),
    [activeExchanges],
  );

  // ── Best APR (always annualised) ──────────────────────────
  const bestApr = useMemo(() => {
    let best = { coin: '—', exchange: '—', rate: 0 };
    for (const coin of coins) {
      const cd = data[coin];
      if (!cd?.Exchanges) continue;
      for (const ex of EXCHANGES) {
        const ed = cd.Exchanges[ex];
        if (!ed) continue;
        for (const k of ['USDT', 'USDC', 'USD'] as const) {
          const v = toNum(ed[k]);
          if (v !== null) {
            const ann = v * 1095;
            if (Math.abs(ann) > Math.abs(best.rate)) best = { coin, exchange: ex, rate: ann };
          }
        }
      }
    }
    return best;
  }, [data, coins]);

  // ── Row extremes for highlighting ─────────────────────────
  const getExtremes = useCallback(
    (coin: string) => {
      const cd = data[coin];
      if (!cd?.Exchanges) return { max: null as number | null, min: null as number | null };
      let max = -Infinity, min = Infinity, found = false;
      for (const ex of visibleExchanges) {
        const ed = cd.Exchanges[ex];
        if (!ed) continue;
        for (const k of ['USDT', 'USDC', 'USD'] as const) {
          const v = toNum(ed[k]);
          if (v !== null) {
            const c = v * PERIOD_MULT[period];
            found = true;
            if (c > max) max = c;
            if (c < min) min = c;
          }
        }
      }
      return found ? { max, min } : { max: null, min: null };
    },
    [data, visibleExchanges, period],
  );

  // ── Rate cell renderer ────────────────────────────────────
  const Rate = ({ val, ext, hero }: {
    val: number | string | null | undefined;
    ext: { max: number | null; min: number | null };
    hero: boolean;
  }) => {
    const r = fmtRate(val);
    if (!r) return <span className="text-[var(--text-muted)] text-xs">—</span>;

    const isBest  = ext.max !== null && ext.max !== ext.min && Math.abs(r.value - ext.max) < 0.0001;
    const isWorst = ext.min !== null && ext.max !== ext.min && Math.abs(r.value - ext.min) < 0.0001;

    return (
      <span className="inline-flex flex-col items-center gap-0.5">
        <span
          className={[
            hero ? 'text-[15px] font-extrabold' : 'text-[13px] font-bold',
            'transition-all duration-300',
            r.positive ? 'text-[var(--color-green)]' : 'text-[var(--color-red)]',
            isBest ? 'rate-best' : '',
            isWorst ? 'rate-worst' : '',
          ].join(' ')}
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {r.text}
        </span>
        {isBest && (
          <span className="text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-[rgba(0,255,136,0.12)] text-[var(--color-green)] border border-[rgba(0,255,136,0.2)] leading-none tracking-wider">
            ▲ HIGH
          </span>
        )}
        {isWorst && (
          <span className="text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-[rgba(255,68,102,0.12)] text-[var(--color-red)] border border-[rgba(255,68,102,0.2)] leading-none tracking-wider">
            ▼ LOW
          </span>
        )}
      </span>
    );
  };

  // ══════════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════════
  return (
    <div className="relative min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-x-hidden">
      <ParticleBackground />

      {/* ─── HEADER ─── */}
      <header className="sticky top-0 z-50 glass border-b border-[var(--border-subtle)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">

          {/* Logo + live status */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00d4ff] to-[#00ff88] flex items-center justify-center shadow-[0_0_24px_rgba(0,212,255,0.25)]">
              <Zap size={20} className="text-[var(--bg-primary)]" />
            </div>
            <div>
              <h1
                className="text-sm font-extrabold tracking-[0.12em] uppercase"
                style={{
                  background: 'linear-gradient(90deg, var(--color-cyan), var(--color-green))',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Funding Rate Terminal
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <div className={`status-dot ${isFetching ? 'syncing' : 'live'}`} />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {isFetching ? 'Syncing…' : 'Live'}
                </span>
              </div>
            </div>
          </div>

          {/* Right: period · countdown · refresh */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Period pills (desktop) */}
            <div className="hidden sm:flex items-center gap-1 p-1 rounded-xl glass">
              {(['8H', '1D', '1Y'] as Period[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase transition-all duration-200 ${
                    period === p
                      ? 'bg-[rgba(0,212,255,0.12)] text-[var(--color-cyan)] shadow-[inset_0_0_12px_rgba(0,212,255,0.08)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <CountdownRing seconds={timer} total={AUTO_REFRESH_SEC} />

            <button
              onClick={fetchRates}
              className={`p-2.5 rounded-xl glass glass-hover transition-all duration-200 active:scale-95 ${isFetching ? 'animate-spin' : ''}`}
              title="Refresh now"
            >
              <RefreshCcw size={16} className="text-[var(--color-cyan)]" />
            </button>
          </div>
        </div>
      </header>

      {/* ─── MAIN ─── */}
      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-6 pb-24 space-y-6">

        {/* ═══ STAT CARDS ═══ */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            icon={<BarChart3 size={18} className="text-white" />}
            label="Monitored Assets"
            value={coins.length}
            accent="cyan"
          />
          <StatCard
            icon={<Activity size={18} className="text-white" />}
            label="Active Exchanges"
            value={activeExchanges.size}
            accent="green"
          />
          <StatCard
            icon={<TrendingUp size={18} className="text-white" />}
            label="Best APR"
            value={bestApr.rate !== 0 ? `${bestApr.rate > 0 ? '+' : ''}${bestApr.rate.toFixed(2)}%` : '—'}
            subtitle={bestApr.coin !== '—' ? `${bestApr.coin} @ ${bestApr.exchange}` : undefined}
            accent="purple"
          />
        </section>

        {/* ═══ PERIOD (mobile only) ═══ */}
        <section className="sm:hidden">
          <div className="flex items-center gap-1 p-1 rounded-xl glass w-fit">
            {(['8H', '1D', '1Y'] as Period[]).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all ${
                  period === p
                    ? 'bg-[rgba(0,212,255,0.12)] text-[var(--color-cyan)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </section>

        {/* ═══ EXCHANGE FILTER ═══ */}
        <section className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
              Exchanges
            </span>
            <button
              onClick={() => setActiveExchanges(new Set(EXCHANGES))}
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[var(--color-cyan)] hover:text-[var(--color-green)] transition-colors"
            >
              <RotateCcw size={10} /> Reset
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXCHANGES.map(ex => (
              <button
                key={ex}
                onClick={() => toggleExchange(ex)}
                className={`px-4 py-2 rounded-xl text-[11px] font-bold border transition-all duration-200 ${
                  activeExchanges.has(ex)
                    ? 'border-[var(--border-accent)] bg-[rgba(0,212,255,0.07)] text-[var(--text-primary)] shadow-[0_0_14px_rgba(0,212,255,0.08)]'
                    : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:border-[var(--border-subtle)]'
                }`}
              >
                {ex}
              </button>
            ))}
          </div>
        </section>

        {/* ═══ ASSET SELECTOR ═══ */}
        <section className="glass rounded-2xl p-4">
          {/* Preset coin toggles */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
              Assets
            </span>
            <button
              onClick={() => {
                const defaults = [...DEFAULT_COINS];
                setCoins(defaults);
                fetchRates(defaults);
              }}
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[var(--color-cyan)] hover:text-[var(--color-green)] transition-colors"
            >
              <RotateCcw size={10} /> Reset
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            {ALL_PRESET_COINS.map(c => {
              const active = coins.includes(c);
              return (
                <button
                  key={c}
                  onClick={() => toggleCoin(c)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all duration-200 ${
                    active
                      ? 'border-[var(--border-accent)] bg-[rgba(0,212,255,0.07)] text-[var(--text-primary)] shadow-[0_0_14px_rgba(0,212,255,0.08)]'
                      : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:border-[var(--border-subtle)]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <CoinIcon symbol={c} className={`w-4 h-4 rounded-full transition-opacity ${active ? '' : 'opacity-40'}`} />
                  {c}
                </button>
              );
            })}
          </div>

          {/* Custom coin chips (user-added, not in presets) */}
          {customCoins.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {customCoins.map(c => (
                <span
                  key={c}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border-accent)] bg-[rgba(0,212,255,0.07)] text-[11px] font-bold text-[var(--text-primary)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <CoinIcon symbol={c} className="w-4 h-4 rounded-full" />
                  {c}
                  <button
                    onClick={() => removeCoin(c)}
                    className="text-[var(--text-muted)] hover:text-[var(--color-red)] transition-colors"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Add custom ticker */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 flex-1 px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus-within:border-[var(--color-cyan)] focus-within:shadow-[0_0_20px_rgba(0,212,255,0.08)] transition-all duration-300">
              <Search size={14} className="text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                value={newCoin}
                onChange={e => setNewCoin(e.target.value)}
                placeholder="Add custom ticker (e.g. LINK, PEPE, ARB…)"
                className="bg-transparent outline-none text-sm w-full text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                onKeyDown={e => e.key === 'Enter' && addCoin()}
              />
            </div>
            <button
              onClick={addCoin}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[var(--border-accent)] bg-[rgba(0,212,255,0.08)] text-[var(--color-cyan)] text-xs font-bold hover:bg-[rgba(0,212,255,0.16)] transition-all duration-200 active:scale-95 whitespace-nowrap"
            >
              <Plus size={14} /> Add
            </button>
          </div>
        </section>

        {/* ═══ DATA TABLE ═══ */}
        <section className="overflow-hidden">
          <div className="glass rounded-2xl overflow-x-auto no-scrollbar shadow-[0_8px_40px_rgba(0,0,0,0.4)]">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="py-4 px-5 sticky left-0 z-10 bg-[var(--bg-surface)] backdrop-blur-xl w-[160px] sm:w-[200px]">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">Asset</span>
                  </th>
                  {visibleExchanges.map(ex => (
                    <th key={ex} className="py-4 px-4 text-center">
                      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--text-secondary)]">{ex}</span>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                <AnimatePresence mode="popLayout">
                  {coins.map((coin, idx) => {
                    const coinRates = data[coin];
                    const isMulti   = MULTI_PAIR_COINS.includes(coin);
                    const isHero    = MULTI_PAIR_COINS.includes(coin);
                    const ext       = getExtremes(coin);

                    return (
                      <motion.tr
                        key={coin}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.02, duration: 0.3 }}
                        className="group border-b border-[var(--border-subtle)] last:border-0 hover:bg-[rgba(0,212,255,0.025)] transition-all duration-200"
                      >
                        {/* ── Asset cell ── */}
                        <td className="py-4 px-5 sticky left-0 z-10 bg-[var(--bg-primary)] group-hover:bg-[rgba(14,18,37,0.95)] backdrop-blur-xl transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <CoinIcon
                                symbol={coin}
                                className={`${isHero ? 'w-9 h-9' : 'w-7 h-7'} rounded-full ring-2 ring-[var(--border-subtle)] group-hover:ring-[var(--border-accent)] transition-all duration-300`}
                              />
                              {isHero && (
                                <div className="absolute -inset-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-400 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(0,212,255,0.18), transparent 70%)' }} />
                              )}
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <span className={`${isHero ? 'text-sm' : 'text-xs'} font-bold tracking-tight`}>{coin}</span>
                              <span className="text-[9px] uppercase text-[var(--text-muted)]" style={{ fontFamily: 'var(--font-mono)' }}>PERP</span>
                            </div>
                          </div>
                        </td>

                        {/* ── Exchange rate cells ── */}
                        {visibleExchanges.map(ex => {
                          const exData     = coinRates?.Exchanges?.[ex];
                          const isSpecial  = ex === 'Backpack' || ex === 'Hyperliquid';

                          /* no data */
                          if (!exData) {
                            return (
                              <td key={ex} className="py-4 px-4 text-center">
                                <span className="text-[var(--text-muted)] text-xs">—</span>
                              </td>
                            );
                          }

                          /* Backpack / Hyperliquid: single rate */
                          if (isSpecial) {
                            return (
                              <td key={ex} className="py-4 px-4 text-center">
                                <Rate val={exData.USDC || exData.USDT} ext={ext} hero={isHero} />
                              </td>
                            );
                          }

                          /* Multi-pair (BTC, ETH, SOL) */
                          if (isMulti) {
                            const usdt = fmtRate(exData.USDT);
                            const usdc = fmtRate(exData.USDC);
                            const usd  = fmtRate(exData.USD);

                            return (
                              <td key={ex} className="py-3 px-3">
                                <div className="flex flex-col items-center gap-1.5">
                                  {usdt && (
                                    <div className="flex items-center justify-between w-[7.5rem] sm:w-[8.5rem] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] group-hover:border-[rgba(38,161,123,0.2)] transition-colors">
                                      <span className="text-[8px] font-bold uppercase text-[#26a17b]">USDT</span>
                                      <Rate val={exData.USDT} ext={ext} hero={false} />
                                    </div>
                                  )}
                                  {usdc && (
                                    <div className="flex items-center justify-between w-[7.5rem] sm:w-[8.5rem] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] group-hover:border-[rgba(39,117,202,0.2)] transition-colors">
                                      <span className="text-[8px] font-bold uppercase text-[#2775ca]">USDC</span>
                                      <Rate val={exData.USDC} ext={ext} hero={false} />
                                    </div>
                                  )}
                                  {usd && (
                                    <div className="flex items-center justify-between w-[7.5rem] sm:w-[8.5rem] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] group-hover:border-[rgba(255,170,0,0.2)] transition-colors">
                                      <span className="text-[8px] font-bold uppercase text-[var(--color-amber)]">COIN</span>
                                      <Rate val={exData.USD} ext={ext} hero={false} />
                                    </div>
                                  )}
                                </div>
                              </td>
                            );
                          }

                          /* Default: single rate */
                          return (
                            <td key={ex} className="py-4 px-4 text-center">
                              <Rate val={exData.USDT || exData.USDC} ext={ext} hero={isHero} />
                            </td>
                          );
                        })}
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </section>

        {/* ═══ FOOTER ═══ */}
        <footer className="flex flex-col md:flex-row items-center justify-between gap-4 py-6 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-8 flex-wrap">
            <div className="flex flex-col">
              <span className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-muted)]">Last Sync</span>
              <span className="text-xs text-[var(--text-secondary)]" style={{ fontFamily: 'var(--font-mono)' }}>
                {lastUpdate || 'Waiting…'}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-muted)]">Tracking</span>
              <span className="text-xs text-[var(--text-secondary)]" style={{ fontFamily: 'var(--font-mono)' }}>
                {coins.length} Assets · {activeExchanges.size} Exchanges
              </span>
            </div>
            {bestApr.coin !== '—' && (
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-muted)]">Top Signal</span>
                <span className="text-xs text-[var(--color-green)]" style={{ fontFamily: 'var(--font-mono)' }}>
                  {bestApr.coin} @ {bestApr.exchange}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-full glass">
            <Clock size={12} className="text-[var(--color-cyan)]" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Real-time Engine
            </span>
          </div>
        </footer>
      </main>
    </div>
  );
}
