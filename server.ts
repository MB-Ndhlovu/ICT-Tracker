import { Hono } from "hono";
import { serveStatic } from "hono/bun";

const app = new Hono();

app.get("/api/health", (c) => c.json({ status: "ok", ts: Date.now() }));

app.get("/api/trades", async (c) => {
  const db = await (await import("./db")).getDb();
  const trades = db.select("SELECT * FROM trades ORDER BY opened DESC").all();
  return c.json({ trades });
});

app.post("/api/trades", async (c) => {
  const db = await (await import("./db")).getDb();
  const body = await c.req.json();
  const {
    symbol, direction, status, lots, pnl,
    opened, closed, sl, tp, atr_multiplier,
    ob_zone, fvg_detected, killzone, session,
    notes
  } = body;
  db.prepare(`
    INSERT INTO trades (symbol,direction,status,lots,pnl,opened,closed,sl,tp,atr_multiplier,ob_zone,fvg_detected,killzone,session,notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(symbol,direction,status,lots,pnl,opened,closed,sl,tp,atr_multiplier,ob_zone?1:0,fvg_detected?1:0,killzone,session,notes||"");
  return c.json({ ok: true }, 201);
});

app.patch("/api/trades/:id", async (c) => {
  const db = await (await import("./db")).getDb();
  const id = c.req.param("id");
  const body = await c.req.json();
  const { status, pnl, closed } = body;
  db.prepare(`UPDATE trades SET status=?,pnl=?,closed=? WHERE id=?`).run(status,pnl,closed,id);
  return c.json({ ok: true });
});

app.delete("/api/trades/:id", async (c) => {
  const db = await (await import("./db")).getDb();
  db.prepare("DELETE FROM trades WHERE id=?").run(c.req.param("id"));
  return c.json({ ok: true });
});

app.get("/api/stats", async (c) => {
  const db = await (await import("./db")).getDb();
  const total = (db.select("SELECT COUNT(*) as c FROM trades").get() as any).c;
  const wins = (db.select("SELECT COUNT(*) as c FROM trades WHERE status='closed' AND pnl>0").get() as any).c;
  const losses = (db.select("SELECT COUNT(*) as c FROM trades WHERE status='closed' AND pnl<=0").get() as any).c;
  const totalPnl = (db.select("SELECT COALESCE(SUM(pnl),0) as v FROM trades").get() as any).v;
  const openPnl = (db.select("SELECT COALESCE(SUM(pnl),0) as v FROM trades WHERE status='open'").get() as any).v;
  const closedPnl = (db.select("SELECT COALESCE(SUM(pnl),0) as v FROM trades WHERE status='closed'").get() as any).v;
  const maxDrawdown = (db.select("SELECT MAX(dd) as v FROM equity_snapshots").get() as any)?.v || 0;
  const symbols = db.select("SELECT symbol, COUNT(*) as c FROM trades GROUP BY symbol ORDER BY c DESC").all();
  const sessions = db.select("SELECT session, COUNT(*) as c FROM trades GROUP BY session").all();
  return c.json({ total, wins, losses, totalPnl, openPnl, closedPnl, maxDrawdown, symbols, sessions });
});

app.get("/api/equity", async (c) => {
  const db = await (await import("./db")).getDb();
  const snaps = db.select("SELECT * FROM equity_snapshots ORDER BY ts ASC").all();
  return c.json({ snaps });
});

app.post("/api/reset", async (c) => {
  const db = await (await import("./db")).getDb();
  db.select("DELETE FROM trades").run();
  db.select("DELETE FROM equity_snapshots").run();
  return c.json({ ok: true });
});

const mode = process.env.NODE_ENV === "production" ? "production" : "development";

if (mode === "production") {
  app.use("/assets/*", serveStatic({ root: "./dist" }));
  app.use(async (c, next) => {
    if (c.req.method !== "GET") return next();
    const path = c.req.path;
    if (path.startsWith("/api/") || path.startsWith("/assets/")) return next();
    const file = Bun.file(`./dist${path}`);
    if (await file.exists()) { const s = await file.stat(); if (s && !s.isDirectory()) return new Response(file); }
    return serveStatic({ path: "./dist/index.html" })(c, next);
  });
}

const port = parseInt(process.env.PORT || "3000", 10);
export default { fetch: app.fetch, port, idleTimeout: 255 };