import { describe, expect, it } from 'vitest';
import { createDatabase } from '../../server/db';
import { translatePlaceholders, wrapSqliteDb } from '../../server/dbAdapter';

describe('Database Adapter & PostgreSQL Placeholder Translation', () => {
  it('translates ? positional placeholders to $1, $2, ... while ignoring single-quoted strings', () => {
    expect(
      translatePlaceholders('SELECT * FROM users WHERE account_number = ? AND role = ?')
    ).toBe('SELECT * FROM users WHERE account_number = $1 AND role = $2');

    expect(
      translatePlaceholders("INSERT INTO logs VALUES (?, 'What''s up?', ?, '100%?')")
    ).toBe("INSERT INTO logs VALUES ($1, 'What''s up?', $2, '100%?')");
  });

  it('commits and rolls back transactions cleanly via DbClient', async () => {
    const sqlite = createDatabase(':memory:');
    const client = wrapSqliteDb(sqlite);
    expect(client.dialect).toBe('sqlite');

    await client.transaction(async (tx) => {
      await tx.run(
        "INSERT INTO users (account_number, role, password_hash, created_at) VALUES (?, 'student', 'h', ?)",
        '444001',
        new Date().toISOString()
      );
    });
    const inserted = await client.get<{ account_number: string }>(
      'SELECT account_number FROM users WHERE account_number = ?',
      '444001'
    );
    expect(inserted?.account_number).toBe('444001');

    await expect(
      client.transaction(async (tx) => {
        await tx.run(
          "INSERT INTO users (account_number, role, password_hash, created_at) VALUES (?, 'student', 'h', ?)",
          '444002',
          new Date().toISOString()
        );
        throw new Error('force rollback');
      })
    ).rejects.toThrow('force rollback');

    const rolledBack = await client.get<{ account_number: string }>(
      'SELECT account_number FROM users WHERE account_number = ?',
      '444002'
    );
    expect(rolledBack).toBeUndefined();
    await client.close();
  });
});
