import type { DatabaseSync } from 'node:sqlite';
import { Pool, type PoolClient, type PoolConfig } from 'pg';

export interface DbClient {
  readonly dialect: 'sqlite' | 'postgres';
  get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function isDbClient(value: unknown): value is DbClient {
  return (
    typeof value === 'object' &&
    value !== null &&
    'dialect' in value &&
    typeof (value as DbClient).get === 'function' &&
    typeof (value as DbClient).all === 'function' &&
    typeof (value as DbClient).run === 'function'
  );
}

export function asDbClient(dbOrClient: DbClient | DatabaseSync): DbClient {
  return isDbClient(dbOrClient) ? dbOrClient : wrapSqliteDb(dbOrClient);
}

/**
 * Converts `?` positional placeholders (outside single-quoted SQL literals)
 * into PostgreSQL `$1, $2, ...` placeholders.
 */
export function translatePlaceholders(sql: string): string {
  let out = '';
  let paramIdx = 0;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        // Escaped single quote inside string literal
        out += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }
    if (ch === '?' && !inSingleQuote) {
      paramIdx++;
      out += `$${paramIdx}`;
      continue;
    }
    out += ch;
  }

  return out;
}

export function wrapSqliteDb(db: DatabaseSync): DbClient {
  const client: DbClient = {
    dialect: 'sqlite',
    async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]) {
      return db.prepare(sql).get(...(params as never[])) as T | undefined;
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async run(sql: string, ...params: unknown[]) {
      const res = db.prepare(sql).run(...(params as never[]));
      return { changes: Number(res.changes) };
    },
    async exec(sql: string) {
      db.exec(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        const result = await fn(client);
        db.exec('COMMIT;');
        return result;
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // Already rolled back
        }
        throw err;
      }
    },
    async close() {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      } catch {
        // Ignore on :memory:
      }
      db.close();
    },
  };
  return client;
}

function buildPgPoolConfig(databaseUrl: string): PoolConfig {
  let cleanUrl = databaseUrl.trim();
  let useSsl = true;

  try {
    const parsed = new URL(cleanUrl);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (sslMode === 'disable' || (isLocalHost && !sslMode)) {
      useSsl = false;
    }
    // Remove sslmode from URL so pg doesn't override ssl.rejectUnauthorized = false
    if (parsed.searchParams.has('sslmode')) {
      parsed.searchParams.delete('sslmode');
      cleanUrl = parsed.toString();
    }
  } catch {
    // Fallback to raw URL with SSL enabled
  }

  return {
    connectionString: cleanUrl,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

function wrapPgRunner(
  runner: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number | null }> },
  poolOrTransaction: {
    transaction: <T>(fn: (tx: DbClient) => Promise<T>) => Promise<T>;
    close: () => Promise<void>;
  }
): DbClient {
  return {
    dialect: 'postgres',
    async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]) {
      const res = await runner.query(translatePlaceholders(sql), params);
      return res.rows[0] as T | undefined;
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]) {
      const res = await runner.query(translatePlaceholders(sql), params);
      return res.rows as T[];
    },
    async run(sql: string, ...params: unknown[]) {
      const res = await runner.query(translatePlaceholders(sql), params);
      return { changes: Number(res.rowCount ?? 0) };
    },
    async exec(sql: string) {
      await runner.query(sql);
    },
    transaction: poolOrTransaction.transaction,
    close: poolOrTransaction.close,
  };
}

export async function createPostgresClient(databaseUrl: string): Promise<DbClient> {
  const pool = new Pool(buildPgPoolConfig(databaseUrl));
  // Verify connectivity immediately on startup
  const probe = await pool.connect();
  probe.release();

  const transaction = async <T>(fn: (tx: DbClient) => Promise<T>): Promise<T> => {
    const conn: PoolClient = await pool.connect();
    const txClient = wrapPgRunner(conn, {
      transaction: async (nested) => nested(txClient),
      close: async () => {},
    });
    try {
      await conn.query('BEGIN');
      const result = await fn(txClient);
      await conn.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await conn.query('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      throw err;
    } finally {
      conn.release();
    }
  };

  return wrapPgRunner(pool, {
    transaction,
    close: async () => {
      await pool.end();
    },
  });
}
