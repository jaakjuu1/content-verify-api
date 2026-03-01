/**
 * Usage Analytics Service
 * Tracks per-endpoint request count, success/failure, response time, and payment amounts.
 * Stores data in a local SQLite database (data/analytics.db).
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/analytics.db');

let db: Database.Database;

function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        endpoint TEXT NOT NULL,
        method TEXT NOT NULL,
        status_code INTEGER NOT NULL,
        response_time_ms INTEGER NOT NULL,
        payment_amount TEXT DEFAULT '0',
        ip TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_requests_endpoint ON requests(endpoint);
      CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests(created_at);
    `);
  }
  return db;
}

/** Record a request to the analytics database */
export function trackRequest(data: {
  endpoint: string;
  method: string;
  statusCode: number;
  responseTimeMs: number;
  paymentAmount?: string;
  ip?: string;
}): void {
  try {
    const database = getDb();
    const stmt = database.prepare(`
      INSERT INTO requests (endpoint, method, status_code, response_time_ms, payment_amount, ip)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      data.endpoint,
      data.method,
      data.statusCode,
      data.responseTimeMs,
      data.paymentAmount || '0',
      data.ip || 'unknown'
    );
  } catch (error) {
    // Analytics should never break the main request flow
    console.error('Analytics tracking error:', error);
  }
}

/** Pricing map for revenue calculation (endpoint path -> USDC amount) */
const ENDPOINT_PRICES: Record<string, number> = {
  '/verify/plagiarism': 0.01,
  '/verify/ai-detection': 0.02,
  '/verify/facts': 0.03,
  '/verify/full': 0.05,
  '/humanize': 0.10,
};

/** Get usage statistics for the admin endpoint */
export function getStats(): {
  totalRequests: number;
  totalRevenue: string;
  endpoints: Record<string, {
    requests: number;
    successes: number;
    failures: number;
    avgResponseTime: number;
  }>;
  periods: {
    last24h: { requests: number; revenue: string };
    last7d: { requests: number; revenue: string };
    last30d: { requests: number; revenue: string };
  };
} {
  const database = getDb();

  // Total requests
  const totalRow = database.prepare('SELECT COUNT(*) as count FROM requests').get() as { count: number };

  // Per-endpoint breakdown
  const endpointRows = database.prepare(`
    SELECT
      endpoint,
      COUNT(*) as requests,
      SUM(CASE WHEN status_code >= 200 AND status_code < 400 THEN 1 ELSE 0 END) as successes,
      SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as failures,
      AVG(response_time_ms) as avg_response_time
    FROM requests
    GROUP BY endpoint
  `).all() as Array<{
    endpoint: string;
    requests: number;
    successes: number;
    failures: number;
    avg_response_time: number;
  }>;

  const endpoints: Record<string, { requests: number; successes: number; failures: number; avgResponseTime: number }> = {};
  let totalRevenue = 0;

  for (const row of endpointRows) {
    endpoints[row.endpoint] = {
      requests: row.requests,
      successes: row.successes,
      failures: row.failures,
      avgResponseTime: Math.round(row.avg_response_time),
    };
    // Revenue = successful paid requests * price
    const price = ENDPOINT_PRICES[row.endpoint] || 0;
    totalRevenue += row.successes * price;
  }

  // Period stats helper
  const getPeriodStats = (interval: string) => {
    const row = database.prepare(`
      SELECT COUNT(*) as requests FROM requests
      WHERE created_at >= datetime('now', ?)
    `).get(interval) as { requests: number };

    const successRows = database.prepare(`
      SELECT endpoint, COUNT(*) as count FROM requests
      WHERE created_at >= datetime('now', ?) AND status_code >= 200 AND status_code < 400
      GROUP BY endpoint
    `).all(interval) as Array<{ endpoint: string; count: number }>;

    let revenue = 0;
    for (const r of successRows) {
      revenue += (ENDPOINT_PRICES[r.endpoint] || 0) * r.count;
    }

    return { requests: row.requests, revenue: revenue.toFixed(2) + ' USDC' };
  };

  return {
    totalRequests: totalRow.count,
    totalRevenue: totalRevenue.toFixed(2) + ' USDC',
    endpoints,
    periods: {
      last24h: getPeriodStats('-1 day'),
      last7d: getPeriodStats('-7 days'),
      last30d: getPeriodStats('-30 days'),
    },
  };
}
