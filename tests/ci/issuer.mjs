import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const origin = 'https://school.example.invalid';
const host = '127.0.0.1';
const randomId = () => randomBytes(16).toString('hex');
const admin = randomBytes(32).toString('hex');
const gate = randomBytes(32).toString('hex');
const pgUrl = process.env.WZ_TEST_POSTGRES;
const backend = pgUrl === undefined ? 'SQLite' : 'PostgreSQL';
const maxCapacity = pgUrl === undefined ? 2000 : 50000;

// No issuer settings, cloud credentials or Wallet signing keys from the runner.
async function database() {
  if (pgUrl === undefined) {
    const dir = await mkdtemp(join(tmpdir(), 'wz-issuer-'));
    return {
      env: { WZ_DATABASE: join(dir, 'tickets.sqlite') },
      close: () => rm(dir, { recursive: true, force: true }),
    };
  }

  // Only use the disposable CI service. Never initialize tables in the supplied
  // database, or drop a database we didn't create ourselves.
  const url = URL.parse(pgUrl);
  assert.ok(url && ['postgresql:', 'postgres:'].includes(url.protocol) &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && !url.search && !url.hash,
  'WZ_TEST_POSTGRES must point to the loopback PostgreSQL test service without URL options');
  const { Client } = createRequire(new URL('../../issuer/package.json', import.meta.url))('pg');
  const client = new Client({ connectionString: url.href, connectionTimeoutMillis: 5000 });
  const name = 'wz_ci_' + randomId();
  try {
    await client.connect();
    await client.query('CREATE DATABASE ' + name);
  } catch {
    await client.end().catch(() => {});
    throw new Error('Could not create an isolated database. Check the CI service and CREATEDB permission.');
  }
  url.pathname = '/' + name;
  return {
    env: { WZ_POSTGRES_URL: url.href, WZ_PG_POOL_SIZE: '4' },
    async close() {
      try {
        await client.query('DROP DATABASE ' + name + ' WITH (FORCE)');
      } finally {
        await client.end();
      }
    },
  };
}

async function freePort() {
  const probe = createServer().listen(0, host);
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

async function launch(env, children, overrides = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, ['issuer/server.mjs'], {
    env: {
      ...env, WZ_PORT: String(port), WZ_ORIGIN: origin, WZ_API_ORIGIN: 'https://issuer.example.invalid',
      WZ_ADMIN_TOKEN: admin, WZ_GATE_TOKEN: gate, ...overrides,
    },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const closed = once(child, 'close');
  children.push(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  });
  const ready = await Promise.race([
    once(child.stdout, 'data', { signal: AbortSignal.timeout(15000) }),
    closed.then(() => null),
  ]);
  assert.ok(ready?.[0].toString().includes('listening on ' + host + ':' + port), 'Issuer did not start');

  return async function request(action, body, expected, options = {}) {
    const headers = { Origin: options.origin ?? origin, 'Content-Type': options.type ?? 'application/json' };
    if (options.token) headers.Authorization = 'Bearer ' + options.token;
    const method = options.method ?? 'POST';
    const response = await fetch('http://' + host + ':' + port + '/api/' + action, {
      method, headers, redirect: 'error', signal: AbortSignal.timeout(10000),
      body: method === 'POST' ? options.raw ?? JSON.stringify(body) : undefined,
    });
    // Keep ticket codes, request bodies, authorization headers and download
    // paths out of assertion diagnostics, including on unexpected responses.
    const label = action.split('/')[0];
    const status = response.status;
    const text = await response.text();
    assert.ok([expected].flat().includes(status), label + ' returned HTTP ' + status + ', expected ' + expected);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(!text.includes(admin) && !text.includes(gate), 'Staff credentials appeared in a response');
    if (status === 204) return { status, headers: response.headers };
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      assert.fail(label + ' returned invalid JSON');
    }
    if (status >= 400) {
      assert.ok(typeof data?.error === 'string' && Object.keys(data).length === 1, label + ' error shape');
      assert.ok(!body?.code || !text.includes(body.code), 'Ticket echoed in an error');
    }
    return { status, data, headers: response.headers };
  };
}

function eventInput(capacity = 2) {
  return {
    school: 'Example Academy', title: 'Club fair', date: '2032-09-08', start: '10:00', end: '11:30',
    timeZone: 'America/Toronto', location: 'Example Hall', capacity, requestId: randomId(),
  };
}

function counters(row, issued, checked) {
  assert.ok(row?.issued === issued && row.checked === checked, 'Incorrect issued or checked-in totals');
  assert.ok(!('code' in row) && !('requestId' in row) && !('request_id' in row), 'Private fields in event status');
}

test(backend + ' issuer HTTP contract', { timeout: 90000 }, async t => {
  const db = await database();
  const children = [];
  t.after(async () => {
    try {
      await Promise.all(children.map(stop => stop()));
    } finally {
      await db.close();
    }
  });
  const first = await launch(db.env, children);
  const second = await launch(db.env, children, { WZ_RATE_WALLET_PER_MINUTE: '1' });
  const organizer = { token: admin };
  const desk = { token: gate };
  const create = async capacity => (await first('create', eventInput(capacity), 201, organizer)).data.event.id;

  await t.test('origins, preflight, HTTP methods and request boundaries', async () => {
    for (const allowed of [origin, 'capacitor://localhost', 'https://localhost']) {
      const { headers } = await first('list', null, 204, { method: 'OPTIONS', origin: allowed });
      assert.equal(headers.get('access-control-allow-origin'), allowed);
      assert.match(headers.get('access-control-allow-headers'), /Authorization/i);
    }
    const denied = await first('list', {}, 403, { ...organizer, origin: 'https://unrelated.example.invalid' });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
    await first('event', null, 405, { method: 'GET' });
    await first('unknown', {}, 404);
    await first('event', {}, 415, { type: 'text/plain' });
    await first('event', {}, 400, { raw: '{' });
    await first('event', [], 400);
    await first('event', { padding: 'x'.repeat(8192) }, 413);
    await first('event', { id: randomId() }, 404);
    await first('claim', { id: randomId(), requestId: 'short' }, 400);
    await first('lookup', { code: randomId() }, 404);
  });

  await t.test('staff authorization, roles and event validation', async () => {
    for (const action of ['create', 'list', 'checkin']) {
      const { headers } = await first(action, {}, 401);
      assert.equal(headers.get('www-authenticate'), 'Bearer');
      await first(action, {}, 401, { token: randomId() });
    }
    await first('create', eventInput(), 403, desk);
    for (const [auth, role] of [[desk, 'gate'], [organizer, 'organizer']]) {
      const { data } = await first('list', {}, 200, auth);
      assert.equal(data.role, role);
      assert.equal(data.canCreate, role === 'organizer');
      assert.equal(data.maxCapacity, maxCapacity);
      assert.equal(data.events.length, 0);
    }
    for (const invalid of [
      { date: '2032-02-31' }, { end: '09:30' }, { timeZone: 'Fake/Nowhere' }, { location: '  ' },
      { capacity: 0 }, { capacity: 1.5 }, { capacity: maxCapacity + 1 }, { requestId: 'bad' },
    ]) {
      await first('create', { ...eventInput(), ...invalid }, 400, organizer);
    }
  });

  await t.test('concurrent create and claim retries across processes keep one event and ticket', async () => {
    const input = eventInput(1);
    const results = await Promise.all([first, second].map(api => api('create', input, 201, organizer)));
    const { id } = results[0].data.event;
    assert.ok(/^[a-f0-9]{32}$/.test(id) && results[1].data.event.id === id);
    counters(results[0].data, 0, 0);
    await second('create', { ...input, location: 'Different hall' }, 409, organizer);
    const other = await create(1);
    const request = { id, requestId: randomId() };
    const tickets = await Promise.all([first, second].map(api => api('claim', request, 201)));
    const { code } = tickets[0].data;
    assert.ok(/^[a-f0-9]{32}$/.test(code) && tickets[1].data.code === code, 'Claim replay changed ticket');
    await second('claim', { ...request, id: other }, 409);
    await first('claim', { id, requestId: randomId() }, 409);
    await second('checkin', { id: other, code }, 409, desk);
    counters((await first('event', { id: other }, 200)).data, 0, 0);
    counters((await second('event', { id }, 200)).data, 1, 0);
    const lookup = (await first('lookup', { code }, 200)).data;
    assert.ok(lookup.event.id === id && lookup.code === code && lookup.checkedAt === null);
    for (const data of [lookup, tickets[0].data]) {
      assert.ok(data.apple === false && data.google === false, 'Unconfigured Wallet advertised as available');
    }
    for (const platform of ['apple', 'google']) await first('wallet', { code, platform }, 503);
    await first('wallet', { code, platform: 'unknown' }, 400);
    await first('apple/' + randomId() + '.pkpass', null, 503, { method: 'GET' });
    await second('wallet', { code, platform: 'apple' }, 503);
    const limited = await second('wallet', { code, platform: 'apple' }, 429);
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    const rows = (await first('list', {}, 200, desk)).data.events;
    assert.equal(rows.filter(row => row.event.id === id).length, 1);
    assert.ok(!JSON.stringify(rows).includes(code), 'List exposed a ticket');
  });

  await t.test('one last seat and one check-in win across independent issuer processes', async () => {
    const id = await create(2);
    const original = (await first('claim', { id, requestId: randomId() }, 201)).data;
    const requests = Array.from({ length: 12 }, () => ({ id, requestId: randomId() }));
    const results = await Promise.all(requests.map((body, i) => (i % 2 ? first : second)('claim', body, [201, 409])));
    assert.equal(results.filter(result => result.status === 201).length, 1);
    const winner = results.findIndex(result => result.status === 201);
    const { code } = results[winner].data;
    assert.ok(code && code !== original.code, 'Distinct claims must return distinct tickets');
    const replay = (await first('claim', requests[winner], 201)).data;
    assert.ok(replay.code === code, 'Full event rejected the original claim retry');
    counters((await second('event', { id }, 200)).data, 2, 0);
    const scans = await Promise.all([first, second, first, second].map((api, i) =>
      api('checkin', { id, code }, 200, i % 2 ? desk : organizer)));
    assert.equal(scans.filter(({ data }) => data.already === false).length, 1);
    assert.equal(scans.filter(({ data }) => data.already === true).length, 3);
    const { checkedAt } = scans[0].data;
    assert.ok(Number.isFinite(Date.parse(checkedAt)));
    for (const { data } of scans) {
      counters(data, 2, 1);
      assert.ok(data.checkedAt === checkedAt, 'Duplicate check-in changed the first scan time');
    }
    const lookup = (await second('lookup', { code }, 200)).data;
    assert.ok(lookup.checkedAt === checkedAt && lookup.code === code);
    const afterScan = await first('claim', requests[winner], 201);
    assert.ok(afterScan.data.code === code && afterScan.data.checkedAt === checkedAt, 'Retry lost the original admission status');
    counters((await first('checkin', { id, code: original.code }, 200, desk)).data, 2, 2);
    const rows = (await second('list', {}, 200, organizer)).data.events;
    counters(rows.find(row => row.event.id === id), 2, 2);
  });
});
