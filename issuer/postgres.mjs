import pg from 'pg';
import { createdEvent, eventStatus, eventValues, replayClaim, requireInput, ticketStatus } from './storage.mjs';

const { Pool } = pg;

export async function openPostgres(connectionString, max) {
  const pool = new Pool({
    connectionString, max, connectionTimeoutMillis: 2_000,
    statement_timeout: 5_000, application_name: 'weekzer0-issuer',
  });
  // An idle connection can be lost during a database restart. The pool can replace it.
  pool.on('error', () => {});

  function connectionError(error) {
    if (error.code) return error;
    return Object.assign(new Error('No database connection available.'), { code: 'STORE_BUSY' });
  }

  async function query(text, params) {
    try {
      return await pool.query(text, params);
    } catch (error) {
      throw connectionError(error);
    }
  }

  async function atomic(operation) {
    const client = await pool.connect().catch(error => { throw connectionError(error); });
    let discard;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        discard = rollbackError;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  try {
    await atomic(async client => {
      await client.query('SELECT pg_advisory_xact_lock(1465524528, 1)');
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS weekzer0_issuer;
        CREATE TABLE IF NOT EXISTS weekzer0_issuer.schema_version (
          singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK(singleton),
          version INTEGER NOT NULL
        );
      `);
      const { rows } = await client.query('SELECT version FROM weekzer0_issuer.schema_version');
      const version = rows[0]?.version ?? 0;
      if (version === 1) return;
      if (version !== 0) throw new Error('Unsupported issuer PostgreSQL schema version.');
      await client.query(`
        CREATE TABLE weekzer0_issuer.events (
          id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL,
          school TEXT NOT NULL, title TEXT NOT NULL, date TEXT NOT NULL,
          start TEXT NOT NULL, "timeZone" TEXT NOT NULL, "end" TEXT NOT NULL, location TEXT NOT NULL,
          capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 50000),
          issued INTEGER NOT NULL DEFAULT 0 CHECK(issued BETWEEN 0 AND capacity),
          checked INTEGER NOT NULL DEFAULT 0 CHECK(checked BETWEEN 0 AND issued)
        );
        CREATE TABLE weekzer0_issuer.tickets (
          code TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES weekzer0_issuer.events(id),
          request_id TEXT UNIQUE NOT NULL, checked_at TEXT
        );
        CREATE TABLE weekzer0_issuer.apple_downloads (
          token BYTEA PRIMARY KEY, code TEXT NOT NULL REFERENCES weekzer0_issuer.tickets(code),
          expires_at BIGINT NOT NULL
        );
        CREATE INDEX apple_downloads_expiry ON weekzer0_issuer.apple_downloads(expires_at);
        INSERT INTO weekzer0_issuer.schema_version(version) VALUES (1)
        ON CONFLICT (singleton) DO UPDATE SET version=EXCLUDED.version;
      `);
    });
  } catch {
    await pool.end();
    throw new Error('Could not initialize the issuer PostgreSQL database.');
  }

  const events = 'weekzer0_issuer.events';
  const tickets = 'weekzer0_issuer.tickets';
  const downloads = 'weekzer0_issuer.apple_downloads';
  const selectEvent = `SELECT * FROM ${events} WHERE id=$1`;
  const selectTicket = `
    SELECT e.*, t.code, t.checked_at FROM ${tickets} t JOIN ${events} e ON e.id=t.event_id WHERE t.code=$1
  `;
  return {
    async event(id) {
      const { rows } = await query(selectEvent, [id]);
      return eventStatus(rows[0]);
    },
    async list() {
      const { rows } = await query(`SELECT * FROM ${events} ORDER BY date, start, id`);
      return rows.map(eventStatus);
    },
    async create(event, requestId) {
      const { rows } = await query(`
        INSERT INTO ${events}(id, school, title, date, start, "end", "timeZone", location, capacity, request_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (request_id) DO NOTHING RETURNING *
      `, [...eventValues(event), requestId]);
      if (rows[0]) return createdEvent(rows[0], event);
      // A separate statement sees the winning insert even when it committed while the insert waited.
      const previous = await query(`SELECT * FROM ${events} WHERE request_id=$1`, [requestId]);
      return createdEvent(previous.rows[0], event);
    },
    async claim(id, code, requestId) {
      return atomic(async client => {
        const { rows } = await client.query(selectEvent + ' FOR UPDATE', [id]);
        const { event, issued } = eventStatus(rows[0]);
        const byRequest = `SELECT event_id, code, checked_at FROM ${tickets} WHERE request_id=$1`;
        const previous = await client.query(byRequest, [requestId]);
        if (previous.rows[0]) return replayClaim(previous.rows[0], event);
        requireInput(issued < event.capacity, 409, 'This event is at capacity.');
        const insert = await client.query(`
          INSERT INTO ${tickets}(code, event_id, request_id) VALUES ($1,$2,$3)
          ON CONFLICT (request_id) DO NOTHING RETURNING code
        `, [code, id, requestId]);
        if (!insert.rows[0]) {
          const winner = await client.query(byRequest, [requestId]);
          return replayClaim(winner.rows[0], event);
        }
        await client.query(`UPDATE ${events} SET issued=issued+1 WHERE id=$1`, [id]);
        return { event, code };
      });
    },
    async lookup(code) {
      const { rows } = await query(selectTicket, [code]);
      return ticketStatus(rows[0]);
    },
    async checkin(id, code) {
      return atomic(async client => {
        const { rows: ticketsFound } = await client.query(`SELECT event_id FROM ${tickets} WHERE code=$1`, [code]);
        requireInput(ticketsFound[0], 404, 'Ticket could not be found.');
        requireInput(ticketsFound[0].event_id === id, 409, 'This ticket belongs to another event.');
        const { rows: eventRows } = await client.query(selectEvent + ' FOR UPDATE', [id]);
        const { event, issued, checked } = eventStatus(eventRows[0]);
        const checkedAt = new Date().toISOString();
        const update = await client.query(`
          UPDATE ${tickets} SET checked_at=$1 WHERE code=$2 AND checked_at IS NULL
        `, [checkedAt, code]);
        if (update.rowCount === 0) {
          const previous = await client.query(`SELECT checked_at FROM ${tickets} WHERE code=$1`, [code]);
          return { event, issued, checked, checkedAt: previous.rows[0].checked_at, already: true };
        }
        await client.query(`UPDATE ${events} SET checked=checked+1 WHERE id=$1`, [id]);
        return { event, issued, checked: checked + 1, checkedAt, already: false };
      });
    },
    async grantDownload(token, code, now, expires) {
      await atomic(async client => {
        await client.query(`
          DELETE FROM ${downloads} WHERE token IN (
            SELECT token FROM ${downloads}
            WHERE expires_at<=$1 ORDER BY expires_at LIMIT 32 FOR UPDATE SKIP LOCKED
          )
        `, [now]);
        await client.query(`INSERT INTO ${downloads}(token, code, expires_at) VALUES ($1,$2,$3)`, [token, code, expires]);
      });
    },
    async readDownload(token, now) {
      const { rows } = await query(`SELECT code FROM ${downloads} WHERE token=$1 AND expires_at>$2`, [token, now]);
      return rows[0]?.code;
    },
    async consumeDownload(token, now) {
      const { rowCount } = await query(`DELETE FROM ${downloads} WHERE token=$1 AND expires_at>$2`, [token, now]);
      return rowCount === 1;
    },
  };
}
