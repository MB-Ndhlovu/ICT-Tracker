import { useState, useEffect } from "react";

const API = "";

interface Trade {
  id: number; symbol: string; direction: string; status: string;
  lots: number; pnl: number; opened: string; closed: string | null;
  sl: number; tp: number; atr_multiplier: number; ob_zone: number;
  fvg_detected: number; killzone: string; session: string; notes: string;
}
interface Stats {
  total: number; wins: number; losses: number; totalPnl: number;
  openPnl: number; closedPnl: number; maxDrawdown: number;
  symbols: { symbol: string; c: number }[];
  sessions: { session: string; c: number }[];
}
interface EquityPt { ts: string; equity: number; dd: number; open_trades: number; }

const SYMBOLS = ["XAUUSD", "NAS100", "US30"];
const SESSIONS = ["London", "New York AM", "New York PM"];

function MetricCard({ label, value, sub, color = "text-white" }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-[#1c1c1e] rounded-2xl p-5 flex flex-col gap-1">
      <span className="text-xs text-[#86868b] font-medium uppercase tracking-wider">{label}</span>
      <span className={`text-3xl font-semibold ${color} tracking-tight`}>{value}</span>
      {sub && <span className="text-xs text-[#86868b]">{sub}</span>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string }> = {
    open: { bg: "bg-blue-500/20", text: "text-blue-400" },
    closed: { bg: "bg-green-500/20", text: "text-green-400" },
    breakeven: { bg: "bg-yellow-500/20", text: "text-yellow-400" },
  };
  const s = map[status] || { bg: "bg-gray-500/20", text: "text-gray-400" };
  return <span className={`text-xs font-medium px-2 py-1 rounded-full ${s.bg} ${s.text}`}>{status}</span>;
}

function EquityCurve({ equity }: { equity: EquityPt[] }) {
  const pts = equity.length > 0 ? equity : [{ ts: new Date().toISOString(), equity: 500, dd: 0, open_trades: 0 }];
  const maxEq = Math.max(...pts.map(e => e.equity), 550);
  const minEq = Math.min(...pts.map(e => e.equity), 450);
  const range = maxEq - minEq || 1;
  const H = 180;
  const W = 700;

  const coords = pts.map((e, i) => ({
    x: i === 0 ? 20 : (i / Math.max(pts.length - 1, 1)) * (W - 40) + 20,
    y: H - 20 - ((e.equity - minEq) / range) * (H - 40),
  }));

  const areaD = `M ${coords.map(p => `${p.x},${p.y}`).join(" L ")} L ${coords[coords.length - 1].x},${H - 20} L 20,${H - 20} Z`;
  const lineD = `M ${coords.map(p => `${p.x},${p.y}`).join(" L ")}`;

  const step = Math.max(1, Math.floor(pts.length / 6));
  const labels = coords.filter((_, i) => i % step === 0);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: "180px" }}>
      <defs>
        <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#30d158" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#30d158" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill="url(#eqGrad)" />
      <path d={lineD} stroke="#30d158" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {labels.map((p, i) => {
        const pt = pts[i * step] || pts[pts.length - 1];
        return (
          <g key={i}>
            <text x={p.x} y={H - 4} fill="#48484a" fontSize="10" textAnchor="middle" fontFamily="sans-serif">
              {new Date(pt.ts).toLocaleDateString("en", { month: "short", day: "numeric" })}
            </text>
            <text x={p.x} y={p.y - 8} fill="#30d158" fontSize="10" fontFamily="sans-serif" textAnchor="middle">
              ${pt.equity.toFixed(0)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function TradeForm({ onSubmit, onClose }: { onSubmit: (t: any) => void; onClose: () => void }) {
  const [form, setForm] = useState({ symbol: "XAUUSD", direction: "buy", lots: "0.01", sl: "200", tp: "600", atr_multiplier: "2", killzone: "London", session: "London", notes: "" });
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#1c1c1e] rounded-3xl p-7 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
        <h2 className="text-xl font-semibold mb-1">Log New Trade</h2>
        <div className="flex gap-2">
          {(["buy", "sell"] as const).map(d => (
            <button key={d} onClick={() => setForm(f => ({ ...f, direction: d }))}
              className={`flex-1 py-3 rounded-2xl text-sm font-semibold transition-all ${form.direction === d ? (d === "buy" ? "bg-green-600 text-white" : "bg-red-600 text-white") : "bg-[#2c2c2e] text-[#86868b]"}`}>
              {d === "buy" ? "LONG" : "SHORT"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs text-[#86868b] uppercase tracking-wider">Symbol</label>
            <select value={form.symbol} onChange={e => setForm(f => ({ ...f, symbol: e.target.value }))}
              className="w-full bg-[#2c2c2e] text-white rounded-2xl px-4 py-3 mt-1 text-sm border-none outline-none">
              {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {([["Lots", "lots", "0.01"], ["Stop Loss (pips)", "sl", "200"], ["Take Profit (pips)", "tp", "600"], ["ATR Multiplier", "atr_multiplier", "2"]] as const).map(([l, k, v]) => (
            <div key={k}>
              <label className="text-xs text-[#86868b] uppercase tracking-wider">{l}</label>
              <input type="number" value={form[k as keyof typeof form]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))}
                className="w-full bg-[#2c2c2e] text-white rounded-2xl px-4 py-3 mt-1 text-sm border-none outline-none" />
            </div>
          ))}
          <div className="col-span-2">
            <label className="text-xs text-[#86868b] uppercase tracking-wider">Session</label>
            <select value={form.session} onChange={e => setForm(f => ({ ...f, session: e.target.value }))}
              className="w-full bg-[#2c2c2e] text-white rounded-2xl px-4 py-3 mt-1 text-sm border-none outline-none">
              {SESSIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-xs text-[#86868b] uppercase tracking-wider">Notes</label>
            <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="e.g. Bullish FVG on M5 + Killzone confirm"
              className="w-full bg-[#2c2c2e] text-white rounded-2xl px-4 py-3 mt-1 text-sm border-none outline-none placeholder:text-[#48484a]" />
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl text-sm font-medium bg-[#2c2c2e] text-[#86868b]">Cancel</button>
          <button onClick={() => onSubmit(form)} className="flex-1 py-3 rounded-2xl text-sm font-semibold bg-white text-black hover:bg-[#f5f5f7]">Log Trade</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [equity, setEquity] = useState<EquityPt[]>([]);
  const [tab, setTab] = useState<"journal" | "stats" | "log">("journal");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [t, s, e] = await Promise.all([
        fetch(`${API}/api/trades`).then(r => r.json()),
        fetch(`${API}/api/stats`).then(r => r.json()),
        fetch(`${API}/api/equity`).then(r => r.json()),
      ]);
      setTrades(t.trades || []);
      setStats(s);
      setEquity(e.snaps || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const submitTrade = async (form: any) => {
    const opened = new Date().toISOString();
    await fetch(`${API}/api/trades`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, status: "open", opened, pnl: 0, ob_zone: 1, fvg_detected: 1 }),
    });
    setShowForm(false);
    load();
  };

  const closeTrade = async (trade: Trade) => {
    await fetch(`${API}/api/trades/${trade.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "closed", pnl: 200, closed: new Date().toISOString() }),
    });
    load();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-[#1d1d1f] border-t-white rounded-full animate-spin" />
          <span className="text-[#86868b] text-sm font-medium">Loading tracker...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000] text-white font-sans">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-row items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">ICT Tracker</h1>
            <p className="text-sm text-[#86868b] mt-0.5">Smart Money Concepts Trading Journal</p>
          </div>
          <button onClick={() => setShowForm(true)}
            className="bg-white text-black text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-[#f5f5f7] transition-colors">
            + New Trade
          </button>
        </div>

        {/* Form Modal */}
        {showForm && <TradeForm onSubmit={submitTrade} onClose={() => setShowForm(false)} />}

        {/* Top Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <MetricCard label="Equity" value={`$${(stats?.totalPnl ?? 0) >= 0 ? "+" : ""}${(stats?.totalPnl ?? 0).toFixed(2)}`} sub="total p/l" color={(stats?.totalPnl ?? 0) >= 0 ? "text-green-400" : "text-red-400"} />
          <MetricCard label="Win Rate" value={`${stats?.wins ?? 0}/${(stats?.wins ?? 0) + (stats?.losses ?? 0)}`} sub={`${((stats?.wins ?? 0) / Math.max((stats?.wins ?? 0) + (stats?.losses ?? 0), 1) * 100).toFixed(1)}%`} />
          <MetricCard label="Closed P&L" value={`$${(stats?.closedPnl ?? 0) >= 0 ? "+" : ""}${(stats?.closedPnl ?? 0).toFixed(2)}`} sub={`${stats?.losses ?? 0} losses`} color={(stats?.closedPnl ?? 0) >= 0 ? "text-green-400" : "text-red-400"} />
          <MetricCard label="Max DD" value={`-$${(stats?.maxDrawdown ?? 0).toFixed(2)}`} sub={`${stats?.total ?? 0} total trades`} color="text-red-400" />
        </div>

        {/* Equity Curve */}
        <div className="bg-[#1c1c1e] rounded-3xl p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-[#86868b]">Equity Curve — R500 Starting Capital</span>
            <span className="text-xs text-[#48484a]">auto-tracked</span>
          </div>
          <EquityCurve equity={equity} />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-5">
          {(["journal", "stats", "log"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`text-sm font-medium px-5 py-2.5 rounded-full transition-all ${tab === t ? "bg-[#1d1d1f] text-white" : "text-[#86868b] hover:text-white"}`}>
              {t === "journal" ? "Journal" : t === "stats" ? "Stats" : "Activity Log"}
            </button>
          ))}
        </div>

        {/* Journal Tab */}
        {tab === "journal" && (
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_80px_80px_80px_100px_auto] gap-2 px-4 py-2 text-xs text-[#48484a] font-medium uppercase tracking-wider">
              <span>Symbol</span><span>Direction</span><span>Lots</span><span>SL</span><span>TP</span><span>Session</span><span></span>
            </div>
            {trades.length === 0 && (
              <div className="text-center py-16 text-[#48484a] text-sm">No trades logged yet. Click "+ New Trade" to start.</div>
            )}
            {trades.map(t => (
              <div key={t.id} className="bg-[#1c1c1e] rounded-2xl px-5 py-4 flex flex-row items-center gap-4 hover:bg-[#1d1d1f] transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-semibold">{t.symbol}</span>
                    <StatusBadge status={t.status} />
                    <span className={`text-xs font-bold ${t.direction === "buy" ? "text-green-400" : "text-red-400"}`}>
                      {t.direction === "buy" ? "LONG" : "SHORT"}
                    </span>
                  </div>
                  <div className="text-xs text-[#48484a] mt-0.5">
                    {new Date(t.opened).toLocaleDateString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <div className="text-sm font-medium text-[#86868b] text-center w-16">{parseFloat(String(t.lots)).toFixed(2)}</div>
                <div className="text-sm font-medium text-red-400 text-center w-16">{String(t.sl)}p</div>
                <div className="text-sm font-medium text-green-400 text-center w-16">{String(t.tp)}p</div>
                <div className="text-sm text-[#86868b] text-center w-24">{t.session}</div>
                <div className="flex gap-2 items-center">
                  {t.status === "open" && (
                    <button onClick={() => closeTrade(t)}
                      className="text-xs font-medium text-white bg-[#2c2c2e] px-3 py-1.5 rounded-full hover:bg-[#3a3a3c]">
                      Close
                    </button>
                  )}
                  {t.pnl !== 0 && (
                    <span className={`text-sm font-semibold ${t.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                      {t.pnl >= 0 ? "+" : ""}{parseFloat(String(t.pnl)).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stats Tab */}
        {tab === "stats" && stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-[#1c1c1e] rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-[#86868b] uppercase tracking-wider mb-4">Performance by Symbol</h3>
              <div className="space-y-4">
                {stats.symbols.map(s => {
                  const st = trades.filter(t => t.symbol === s.symbol);
                  const wins = st.filter(t => t.pnl > 0).length;
                  const wr = st.length > 0 ? (wins / st.length * 100).toFixed(0) : "0";
                  return (
                    <div key={s.symbol} className="flex items-center justify-between">
                      <span className="text-base font-semibold">{s.symbol}</span>
                      <div className="flex items-center gap-3">
                        <div className="w-28 h-1.5 bg-[#2c2c2e] rounded-full overflow-hidden">
                          <div className="h-full bg-[#30d158] rounded-full" style={{ width: `${wr}%` }} />
                        </div>
                        <span className="text-sm text-[#86868b] w-10 text-right">{wr}%</span>
                      </div>
                    </div>
                  );
                })}
                {stats.symbols.length === 0 && <p className="text-[#48484a] text-sm">No data yet.</p>}
              </div>
            </div>
            <div className="bg-[#1c1c1e] rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-[#86868b] uppercase tracking-wider mb-4">Sessions</h3>
              <div className="space-y-4">
                {stats.sessions.map(s => (
                  <div key={s.session} className="flex items-center justify-between">
                    <span className="text-base font-semibold">{s.session}</span>
                    <span className="text-sm text-[#86868b]">{s.c} trades</span>
                  </div>
                ))}
                {stats.sessions.length === 0 && <p className="text-[#48484a] text-sm">No session data yet.</p>}
              </div>
            </div>
          </div>
        )}

        {/* Log Tab */}
        {tab === "log" && (
          <div className="bg-[#1c1c1e] rounded-3xl p-6">
            <h3 className="text-sm font-semibold text-[#86868b] uppercase tracking-wider mb-4">Activity Log</h3>
            <div className="space-y-2 text-sm">
              {[
                { msg: "System initialized — ICT MT5 Tracker v1.0", time: new Date().toISOString() },
                ...trades.slice(0, 10).map(t => ({
                  msg: `${t.status === "open" ? "New" : "Closed"} ${t.direction.toUpperCase()} ${t.symbol} @ ${(t.opened || "").slice(0, 16).replace("T", " ")}`,
                  time: t.closed || t.opened,
                })),
              ].map((l, i) => (
                <div key={i} className="flex gap-3 py-2 border-b border-[#2c2c2e] last:border-0">
                  <span className="text-[#48484a] text-xs font-mono w-36 shrink-0">
                    {new Date(l.time).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                  <span className="text-[#86868b]">{l.msg}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}