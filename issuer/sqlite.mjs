import { DatabaseSync } from 'node:sqlite';
import { createdEvent, eventStatus, eventValues, replayClaim, requireInput, ticketStatus } from './storage.mjs';

export function openSqlite(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=1000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

  function atomic(operation) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  atomic(() => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 1) return;
    if (version !== 0) throw new Error('Unsupported issuer SQLite schema version.');
    db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, school TEXT NOT NULL, title TEXT NOT NULL,
        date TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL,
        timeZone TEXT NOT NULL, location TEXT NOT NULL,
        capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 2000)
      );
      CREATE TABLE IF NOT EXISTS tickets (
        code TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id), checked_at TEXT
      );
      CREATE INDEX IF NOT EXISTS tickets_event ON tickets(event_id, checked_at);
      CREATE TABLE IF NOT EXISTS apple_downloads (
        token BLOB PRIMARY KEY NOT NULL, code TEXT NOT NULL REFERENCES tickets(code), expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS apple_downloads_expiry ON apple_downloads(expires_at);
      ALTER TABLE events ADD COLUMN issued INTEGER NOT NULL DEFAULT 0 CHECK(issued BETWEEN 0 AND capacity);
      ALTER TABLE events ADD COLUMN checked INTEGER NOT NULL DEFAULT 0 CHECK(checked BETWEEN 0 AND issued);
      ALTER TABLE events ADD COLUMN request_id TEXT;
      ALTER TABLE tickets ADD COLUMN request_id TEXT;
      CREATE UNIQUE INDEX events_request ON events(request_id);
      CREATE UNIQUE INDEX tickets_request ON tickets(request_id);
      UPDATE events SET
        issued=(SELECT count(*) FROM tickets WHERE event_id=events.id),
        checked=(SELECT count(*) FROM tickets WHERE event_id=events.id AND checked_at IS NOT NULL);
      PRAGMA user_version=1;
    `);
  });

  const sql = query => db.prepare(query);
  const status = sql('SELECT * FROM events WHERE id=?');
  const allEvents = sql('SELECT * FROM events ORDER BY date, start, id');
  const createRequest = sql('SELECT * FROM events WHERE request_id=?');
  const insertEvent = sql(`
    INSERT INTO events(id, school, title, date, start, end, timeZone, location, capacity, request_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const claimRequest = sql('SELECT event_id, code, checked_at FROM tickets WHERE request_id=?');
  const insertTicket = sql('INSERT INTO tickets(code, event_id, request_id) VALUES (?, ?, ?)');
  const addIssued = sql('UPDATE events SET issued=issued+1 WHERE id=?');
  const ticket = sql(`
    SELECT events.*, tickets.code, tickets.checked_at FROM tickets
    JOIN events ON events.id=tickets.event_id WHERE tickets.code=?
  `);
  const markChecked = sql('UPDATE tickets SET checked_at=? WHERE code=?');
  const addChecked = sql('UPDATE events SET checked=checked+1 WHERE id=?');
  const pruneDownloads = sql(`
    DELETE FROM apple_downloads WHERE token IN (
      SELECT token FROM apple_downloads WHERE expires_at<=? ORDER BY expires_at LIMIT 32
    )
  `);
  const insertDownload = sql('INSERT INTO apple_downloads(token, code, expires_at) VALUES (?, ?, ?)');
  const readDownload = sql('SELECT code FROM apple_downloads WHERE token=? AND expires_at>?');
  const consumeDownload = sql('DELETE FROM apple_downloads WHERE token=? AND expires_at>? RETURNING code');

  return {
    event: id => eventStatus(status.get(id)),
    list: () => allEvents.all().map(eventStatus),
    async create(event, requestId) {
      return atomic(() => {
        const previous = createRequest.get(requestId);
        if (previous) return createdEvent(previous, event);
        insertEvent.run(...eventValues(event), requestId);
        return { event, issued: 0, checked: 0 };
      });
    },
    async claim(id, code, requestId) {
      return atomic(() => {
        const { event, issued } = eventStatus(status.get(id));
        const previous = claimRequest.get(requestId);
        if (previous) return replayClaim(previous, event);
        requireInput(issued < event.capacity, 409, 'This event is at capacity.');
        insertTicket.run(code, id, requestId);
        addIssued.run(id);
        return { event, code };
      });
    },
    lookup: code => ticketStatus(ticket.get(code)),
    async checkin(id, code) {
      return atomic(() => {
        const current = ticketStatus(ticket.get(code));
        requireInput(current.event.id === id, 409, 'This ticket belongs to another event.');
        const { event, issued, checked } = current;
        if (current.checkedAt !== null) {
          return { event, issued, checked, checkedAt: current.checkedAt, already: true };
        }
        const checkedAt = new Date().toISOString();
        markChecked.run(checkedAt, code);
        addChecked.run(id);
        return { event, issued, checked: checked + 1, checkedAt, already: false };
      });
    },
    grantDownload(token, code, now, expires) {
      atomic(() => {
        pruneDownloads.run(now);
        insertDownload.run(token, code, expires);
      });
    },
    readDownload: (token, now) => readDownload.get(token, now)?.code,
    consumeDownload: (token, now) => Boolean(consumeDownload.get(token, now)),
  };
}
