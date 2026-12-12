import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { applePass, googlePass } from './signing.mjs';
import { requireInput, RequestError } from './storage.mjs';
import { walletOptions } from './wallets.mjs';

const host = '127.0.0.1';
const bodyLimit = 8_192;
const appleLinkLifetime = 2 * 60_000;
const idPattern = /^[a-f0-9]{32}$/;
const localTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const postActions = new Set(['event', 'claim', 'lookup', 'wallet', 'create', 'list', 'checkin']);
const adminActions = new Set(['create', 'list', 'checkin']);

function integerSetting(name, defaultValue, minimum, maximum) {
  const value = Number(process.env[name] ?? defaultValue);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(name + ' must be a whole number between ' + minimum + ' and ' + maximum + '.');
  }
  return value;
}

function tokenSetting(name, value) {
  if (!value || value.length < 32 || value.length > 512 || !/^[!-~]+$/.test(value)) {
    throw new Error(name + ' must be a random token with 32 to 512 printable ASCII characters and no spaces.');
  }
  return value;
}

function httpsOrigin(name) {
  const value = process.env[name];
  const url = URL.parse(value ?? '');
  if (url?.protocol !== 'https:' || url.origin !== value) {
    throw new Error(name + ' must be an exact HTTPS origin, without a trailing slash.');
  }
  return url.origin;
}

const websiteOrigin = httpsOrigin('WZ_ORIGIN');
const apiOrigin = httpsOrigin('WZ_API_ORIGIN');
const origins = new Set([websiteOrigin, 'capacitor://localhost', 'https://localhost']);
const adminToken = tokenSetting('WZ_ADMIN_TOKEN', process.env.WZ_ADMIN_TOKEN);
const gateToken = process.env.WZ_GATE_TOKEN === undefined
  ? undefined : tokenSetting('WZ_GATE_TOKEN', process.env.WZ_GATE_TOKEN);
if (gateToken === adminToken) throw new Error('WZ_GATE_TOKEN must differ from WZ_ADMIN_TOKEN.');
const port = integerSetting('WZ_PORT', 4180, 1, 65535);
const providers = walletOptions();
const digest = value => createHash('sha256').update(value).digest();
const adminDigest = digest('Bearer ' + adminToken);
const gateDigest = gateToken ? digest('Bearer ' + gateToken) : undefined;
const randomId = () => randomBytes(16).toString('hex');
const postgresUrl = process.env.WZ_POSTGRES_URL;
const maxCapacity = postgresUrl ? 50_000 : 2_000;
const store = await openStore();

async function openStore() {
  if (postgresUrl) {
    const { openPostgres } = await import('./postgres.mjs');
    return openPostgres(postgresUrl, integerSetting('WZ_PG_POOL_SIZE', 8, 1, 64));
  }
  const databasePath = process.env.WZ_DATABASE ?? '';
  const projectPath = decodeURIComponent(new URL('../', import.meta.url).pathname);
  const databaseParts = databasePath.split('/').slice(1);
  if (!databasePath.startsWith('/') || databasePath.startsWith(projectPath) ||
      databaseParts.some(part => !part || part === '.' || part === '..')) {
    throw new Error('WZ_DATABASE must be an absolute file path outside the RallyRibbon source tree.');
  }
  const { openSqlite } = await import('./sqlite.mjs');
  return openSqlite(databasePath);
}

function validId(value, label) {
  requireInput(typeof value === 'string' && value.length === 32 && idPattern.test(value), 400,
    label + ' must be 32 lowercase hexadecimal characters.');
  return value;
}

function requiredText(value, label, maxLength) {
  requireInput(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength, 400,
    label + ' must have 1 to ' + maxLength + ' characters.');
  return value.trim();
}

function dateIsValid(date) {
  if (typeof date !== 'string' || date.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T00:00:00.000Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}

function timeZoneIsValid(timeZone) {
  if (typeof timeZone !== 'string' || timeZone.length > 128 || !/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(timeZone)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function eventInput({ school, title, date, start, end, timeZone, location, capacity }) {
  school = requiredText(school, 'School', 120);
  title = requiredText(title, 'Title', 160);
  location = requiredText(location, 'Location', 200);
  requireInput(dateIsValid(date), 400, 'Use a valid date in YYYY-MM-DD format.');
  requireInput([start, end].every(time => typeof time === 'string' && time.length === 5 && localTime.test(time)) &&
    end > start, 400, 'Use local HH:mm times and an end time after the start time.');
  requireInput(timeZoneIsValid(timeZone), 400, 'Use an IANA time zone such as America/Toronto.');
  requireInput(Number.isInteger(capacity) && capacity >= 1 && capacity <= maxCapacity, 400,
    'Capacity must be a whole number from 1 to ' + maxCapacity + '.');
  return { id: randomId(), school, title, date, start, end, timeZone, location, capacity };
}

async function claim({ id, requestId }) {
  const ticket = await store.claim(validId(id, 'Event ID'), randomId(), validId(requestId, 'Request ID'));
  return { checkedAt: null, ...ticket, ...providers };
}

async function lookup(code) {
  const { event, checkedAt } = await store.lookup(validId(code, 'Ticket code'));
  return { event, code, checkedAt, ...providers };
}

async function wallet(code, platform) {
  requireInput(platform === 'apple' || platform === 'google', 400, 'Choose Apple or Google Wallet.');
  const { event } = await lookup(code);
  requireInput(providers[platform], 503, 'This wallet provider is unavailable.');
  if (platform === 'google') {
    try {
      return { url: await googlePass(event, code) };
    } catch (error) {
      if (error?.code === 'SIGNING_BUSY') throw error;
      throw new RequestError(503, 'Google Wallet could not prepare this pass.');
    }
  }

  const token = randomId();
  const now = Date.now();
  await store.grantDownload(digest(token), code, now, now + appleLinkLifetime);
  return { url: new URL('/api/apple/' + token + '.pkpass', apiOrigin).href };
}

const unavailableDownload = 'This pass link has expired or was already used. Request a new link.';

async function downloadApple(token) {
  requireInput(providers.apple, 503, 'Apple Wallet is unavailable.');
  const tokenDigest = digest(token);
  const code = await store.readDownload(tokenDigest, Date.now());
  requireInput(code, 404, unavailableDownload);
  const { event } = await lookup(code);
  let pass;
  try {
    pass = await applePass(event, code);
  } catch (error) {
    if (error?.code === 'SIGNING_BUSY') throw error;
    throw new RequestError(503, 'Apple Wallet could not prepare this pass.');
  }
  requireInput(await store.consumeDownload(tokenDigest, Date.now()), 404, unavailableDownload);
  return pass;
}

const defaultRates = postgresUrl
  ? { unauthorized: 240, create: 300, list: 1800, event: 12_000, claim: 6000, lookup: 9000, wallet: 3600, download: 3600, checkin: 9000 }
  : { unauthorized: 120, create: 120, list: 600, event: 3600, claim: 1200, lookup: 2400, wallet: 600, download: 600, checkin: 3600 };
const limits = Object.fromEntries(Object.entries(defaultRates).map(([action, limit]) => [
  action, integerSetting('WZ_RATE_' + action.toUpperCase() + '_PER_MINUTE', limit, 1, 1_000_000),
]));
const rateWindows = new Map();
const maxInFlight = integerSetting('WZ_MAX_IN_FLIGHT', postgresUrl ? 256 : 128, 1, 4096);
let inFlight = 0;

function throttle(action, response) {
  // A per-process token bucket allows short bursts while enforcing a sustained budget.
  const limit = limits[action];
  const burst = Math.max(1, Math.ceil(limit / 6));
  const now = performance.now();
  const previous = rateWindows.get(action);
  const available = previous ? Math.min(burst, previous.available + (now - previous.at) * limit / 60_000) : burst;
  if (available < 1) {
    response.setHeader('Retry-After', String(Math.max(1, Math.ceil((1 - available) * 60 / limit))));
    throw new RequestError(429, 'Too many requests. Try again shortly.');
  }
  rateWindows.set(action, { available: available - 1, at: now });
}

function authorize(action, authorization, response) {
  if (!adminActions.has(action)) return;
  const presented = digest(authorization ?? '');
  if (timingSafeEqual(presented, adminDigest)) return 'organizer';
  if (gateDigest && timingSafeEqual(presented, gateDigest)) {
    requireInput(action === 'list' || action === 'checkin', 403, 'This token can only list events and check in tickets.');
    return 'gate';
  }
  throttle('unauthorized', response);
  response.setHeader('WWW-Authenticate', 'Bearer');
  throw new RequestError(401, 'A staff token is required.');
}

function cors(request, response) {
  response.setHeader('Vary', 'Origin');
  const origin = request.headers.origin;
  if (origin === undefined) return;
  requireInput(origins.has(origin), 403, 'This origin is not allowed.');
  response.setHeader('Access-Control-Allow-Origin', origin);
}

async function readJson(request) {
  const type = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  requireInput(type === 'application/json', 415, 'Use application/json.');
  requireInput(Number(request.headers['content-length'] ?? 0) <= bodyLimit, 413, 'Request body is too large.');
  const chunks = [];
  let total = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    requireInput(total <= bodyLimit, 413, 'Request body is too large.');
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'Send a valid JSON object.');
  }
  requireInput(value && typeof value === 'object' && !Array.isArray(value), 400, 'Send a JSON object.');
  return value;
}

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

async function handle(request, response) {
  cors(request, response);
  const path = request.url ?? '';
  const action = path.startsWith('/api/') ? path.slice(5) : '';
  const appleDownload = /^\/api\/apple\/([a-f0-9]{32})\.pkpass$/.exec(path);
  requireInput(postActions.has(action) || appleDownload, 404, 'Action could not be found.');
  const method = appleDownload ? 'GET' : 'POST';

  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Methods': method + ', OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    }).end();
    return;
  }
  if (request.method !== method) {
    response.setHeader('Allow', method + ', OPTIONS');
    throw new RequestError(405, 'Use ' + method + ' for this action.');
  }

  if (appleDownload) {
    throttle('download', response);
    const pass = await downloadApple(appleDownload[1]);
    response.writeHead(200, {
      'Content-Type': 'application/vnd.apple.pkpass',
      'Content-Disposition': 'attachment; filename="RallyRibbon.pkpass"',
    }).end(pass);
    return;
  }

  const role = authorize(action, request.headers.authorization, response);
  throttle(action, response);
  const input = await readJson(request);
  switch (action) {
    case 'event': return json(response, 200, await store.event(validId(input.id, 'Event ID')));
    case 'claim': return json(response, 201, await claim(input));
    case 'lookup': return json(response, 200, await lookup(input.code));
    case 'wallet': return json(response, 200, await wallet(input.code, input.platform));
    case 'create': return json(response, 201, await store.create(eventInput(input), validId(input.requestId, 'Request ID')));
    case 'list': return json(response, 200, { events: await store.list(), role, maxCapacity, canCreate: role === 'organizer' });
    case 'checkin': return json(response, 200, await store.checkin(validId(input.id, 'Event ID'), validId(input.code, 'Ticket code')));
  }
}

function isStorageBusy(error) {
  if (error?.code === 'ERR_SQLITE_ERROR') return [5, 6].includes(error.errcode & 0xff);
  return ['STORE_BUSY', '40001', '40P01', '53300', '55P03', '57014', '57P01', '57P02', '57P03',
    'ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT'].includes(error?.code);
}

const server = createServer({
  headersTimeout: 10_000, requestTimeout: 15_000, connectionsCheckingInterval: 1_000,
}, async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (inFlight >= maxInFlight) {
    response.setHeader('Connection', 'close');
    response.setHeader('Retry-After', '1');
    try {
      cors(request, response);
      return json(response, 503, { error: 'The issuer is busy. Try again shortly.' });
    } catch (error) {
      return json(response, error.status, { error: error.message });
    }
  }
  inFlight += 1;
  try {
    await handle(request, response);
  } catch (error) {
    if (response.headersSent || response.destroyed) return;
    if (!request.complete) response.setHeader('Connection', 'close');
    if (error instanceof RequestError) return json(response, error.status, { error: error.message });
    if (error?.code === 'SIGNING_BUSY') {
      response.setHeader('Retry-After', '2');
      return json(response, 503, { error: 'Wallet signing is busy. Try again shortly.' });
    }
    if (isStorageBusy(error)) {
      response.setHeader('Retry-After', '1');
      return json(response, 503, { error: 'The issuer is busy. Try again shortly.' });
    }
    return json(response, 500, { error: 'The issuer could not complete this request.' });
  } finally {
    inFlight -= 1;
  }
});

server.listen(port, host, () => console.log('RallyRibbon issuer listening on ' + host + ':' + port));
