import { Database } from "bun:sqlite";

let db: Database | null = null;

export function getDb() {
  if (!db) {
    db = new Database("./ict-tracker.db");
    db.execute(`
      CREATE TABLE IF NOT EXISTS trades (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol    TEXT NOT NULL,
        direction TEXT NOT NULL,
        status    TEXT NOT NULL DEFAULT 'open',
        lots      REAL NOT NULL DEFAULT 0.01,
        pnl       REAL NOT NULL DEFAULT 0,
        opened    TEXT NOT NULL,
        closed    TEXT,
        sl        REAL,
        tp        REAL,
        atr_multiplier REAL DEFAULT 2.0,
        ob_zone   INTEGER DEFAULT 0,
        fvg_detected INTEGER DEFAULT 0,
        killzone  TEXT,
        session   TEXT,
        notes     TEXT
      );
    `);
    db.execute(`
      CREATE TABLE IF NOT EXISTS equity_snapshots (
        id  INTEGER PRIMARY KEY AUTOINCREMENT,
        ts  TEXT NOT NULL,
        equity REAL NOT NULL,
        dd   REAL NOT NULL DEFAULT 0,
        open_trades INTEGER DEFAULT 0
      );
    `);
  }
  return db;
}

// Extend Database to add select helper
declare module "bun:sqlite" {
  interface Database {
    select<T>(query: string): { all(): T[]; get(): T | null };
  }
}
(db as any).select = function(query: string) {
  return { all: () => this.prepare(query).all(), get: () => this.prepare(query).get() };
};