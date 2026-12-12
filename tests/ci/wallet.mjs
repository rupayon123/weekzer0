import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes, verify, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { walletOptions } from '../../issuer/wallets.mjs';

const event = {
  id: 'a'.repeat(32), school: 'Example School', title: 'Studio tour', location: 'Sample Hall',
  date: '2024-11-03', start: '01:30', end: '02:30', timeZone: 'America/Toronto',
};
// The first 01:30 precedes the clock change. The end is on standard time.
const times = { start: '2024-11-03T01:30:00-04:00', end: '2024-11-03T02:30:00-05:00' };
const origin = 'https://orientation.example.invalid';
const issuer = '1234567890123456789';
const email = 'signer@example.invalid';
const team = 'DEMO000001';
const passType = 'pass.invalid.example.orientation';
const digest = (algorithm, data) => createHash(algorithm).update(data).digest('hex');

// Keep keys, archives and bearer links out of the checkout, subprocess environment and logs.
function fixtures(directory) {
  const file = name => join(directory, name);
  const read = name => readFileSync(file(name));
  const write = (name, bytes) => writeFileSync(file(name), bytes, { mode: 0o600 });
  function run(program, ...args) {
    const result = spawnSync(program, args, {
      cwd: directory, env: { PATH: process.env.PATH, LC_ALL: 'C' }, timeout: 15_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    assert.equal(result.status, 0, `${program} ${args[0]} failed`);
    return result.stdout;
  }
  const openssl = (...args) => run('openssl', ...args);
  openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '2',
    '-keyout', 'ca.key', '-out', 'ca.pem', '-subj', '/CN=Temporary test authority',
    '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign');
  openssl('genrsa', '-traditional', '-out', 'pass.key', '2048');
  openssl('req', '-new', '-key', 'pass.key', '-out', 'pass.csr',
    '-subj', `/O=Example School/OU=${team}/CN=Pass Type ID: ${passType}/UID=${passType}`);
  write('leaf.cnf', 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\n');
  openssl('x509', '-req', '-in', 'pass.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-set_serial', '2',
    '-sha256', '-days', '1', '-extfile', 'leaf.cnf', '-out', 'pass.pem');

  openssl('genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048', '-out', 'google.key');
  const publicKey = openssl('pkey', '-in', 'google.key', '-pubout');
  write('account.json', JSON.stringify({
    type: 'service_account', client_email: email, private_key: read('google.key').toString('utf8'),
  }));
  Object.assign(process.env, {
    WZ_ORIGIN: origin, WZ_APPLE_PASS_TYPE_ID: passType, WZ_APPLE_TEAM_ID: team,
    WZ_APPLE_WWDR_FILE: file('ca.pem'), WZ_APPLE_SIGNER_CERT_FILE: file('pass.pem'),
    WZ_APPLE_SIGNER_KEY_FILE: file('pass.key'), WZ_GOOGLE_ISSUER_ID: issuer,
    WZ_GOOGLE_SERVICE_ACCOUNT_FILE: file('account.json'),
    WZ_SIGNING_WORKERS: '1', WZ_SIGNING_QUEUE: '1', WZ_SIGNING_TIMEOUT_MS: '30000',
  });
  return { read, write, run, openssl, publicKey };
}

function parse(bytes) {
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { assert.fail('Malformed wallet JSON'); }
}

function inspectApple(archive, serial, { read, write, run, openssl }) {
  assert.ok(Buffer.isBuffer(archive), 'Apple worker must return a binary pass');
  write('ticket.pkpass', archive);
  const names = run('unzip', '-Z1', 'ticket.pkpass').toString().trim().split('\n');
  assert.deepEqual(names.sort(), ['icon.png', 'manifest.json', 'pass.json', 'signature']);
  const entry = name => run('unzip', '-p', 'ticket.pkpass', name);
  const manifest = entry('manifest.json');
  const json = entry('pass.json');
  const icon = entry('icon.png');
  assert.ok(icon.equals(readFileSync(new URL('../../public/assets/icon-192.png', import.meta.url))));
  assert.deepEqual(parse(manifest), { 'icon.png': digest('sha1', icon), 'pass.json': digest('sha1', json) });
  write('manifest.json', manifest);
  write('signature', entry('signature'));
  // Verify the detached CMS signature and the chain to the temporary authority.
  const verified = openssl('cms', '-verify', '-binary', '-inform', 'DER', '-in', 'signature',
    '-content', 'manifest.json', '-CAfile', 'ca.pem', '-purpose', 'any', '-signer', 'actual.pem');
  assert.ok(verified.equals(manifest), 'CMS must authenticate the exact manifest bytes');
  assert.ok(new X509Certificate(read('actual.pem')).raw.equals(new X509Certificate(read('pass.pem')).raw),
    'Unexpected signing certificate');

  const pass = parse(json);
  assert.equal(pass.formatVersion, 1);
  assert.equal(pass.passTypeIdentifier, passType);
  assert.equal(pass.teamIdentifier, team);
  assert.equal(pass.organizationName, event.school);
  assert.ok(pass.serialNumber === serial, 'Unexpected Apple serial');
  const ticket = pass.eventTicket;
  const value = (fields, key) => fields.find(field => field.key === key)?.value;
  assert.equal(value(ticket.primaryFields, 'event'), event.title);
  assert.equal(value(ticket.auxiliaryFields, 'venue'), event.location);
  assert.equal(value(ticket.secondaryFields, 'start'), times.start);
  assert.equal(value(ticket.backFields, 'end'), times.end);
  assert.equal(value(ticket.backFields, 'zone'), event.timeZone);
  assert.equal(pass.barcodes.length, 1);
  assert.equal(pass.barcodes[0].format, 'PKBarcodeFormatQR');
  return pass.barcodes[0].message;
}

function inspectGoogle(link, serial, publicKey, issuedAfter) {
  const prefix = 'https://pay.google.com/gp/v/save/';
  assert.ok(typeof link === 'string' && link.startsWith(prefix), 'Unexpected Save link');
  const pieces = link.slice(prefix.length).split('.');
  assert.ok(pieces.length === 3 && pieces.every(piece => /^[\w-]+$/.test(piece)), 'Malformed Save JWT');
  const [header, payload, signature] = pieces;
  const bytes = part => Buffer.from(part, 'base64url');
  assert.ok(verify('RSA-SHA256', Buffer.from(header + '.' + payload), publicKey, bytes(signature)),
    'Google JWT signature mismatch');
  assert.deepEqual(parse(bytes(header)), { alg: 'RS256', typ: 'JWT' });
  const claims = parse(bytes(payload));
  assert.equal(claims.iss, email);
  assert.equal(claims.aud, 'google');
  assert.equal(claims.typ, 'savetowallet');
  assert.deepEqual(claims.origins, [origin]);
  assert.ok(Number.isInteger(claims.iat) && claims.iat >= issuedAfter && claims.iat <= Math.floor(Date.now() / 1000));
  const { eventTicketClasses: classes, eventTicketObjects: tickets } = claims.payload;
  assert.equal(classes.length, 1);
  assert.equal(tickets.length, 1);
  const [group] = classes;
  const [ticket] = tickets;
  assert.equal(group.id, `${issuer}.wz_event_${event.id}`);
  assert.equal(group.issuerName, event.school);
  assert.equal(group.reviewStatus, 'UNDER_REVIEW');
  assert.equal(group.eventName.defaultValue.value, event.title);
  assert.equal(group.venue.name.defaultValue.value, event.location);
  assert.deepEqual(group.dateTime, times);
  assert.ok(ticket.id === `${issuer}.wz_ticket_${serial}`, 'Unexpected Google ticket ID');
  assert.equal(ticket.classId, group.id);
  assert.equal(ticket.state, 'ACTIVE');
  assert.equal(ticket.barcode.type, 'QR_CODE');
  return ticket.barcode.value;
}

test('Wallet signing with isolated synthetic issuer material', { timeout: 90_000 }, async t => {
  // node --test isolates this file. Never fall back to credentials from the runner.
  for (const key of Object.keys(process.env)) if (key.startsWith('WZ_')) delete process.env[key];
  assert.deepEqual(walletOptions(), { apple: false, google: false });
  const directory = mkdtempSync(join(tmpdir(), 'weekzer0-wallet-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const fixture = fixtures(directory);
  assert.deepEqual(walletOptions(), { apple: true, google: true });
  // Pool limits are read at import time. Submit synchronously so saturation is deterministic.
  const { applePass, googlePass } = await import('../../issuer/signing.mjs');
  const code = randomBytes(16).toString('hex');
  const serial = digest('sha256', code);
  const issuedAfter = Math.floor(Date.now() / 1000);
  const [archive, link] = await Promise.all([
    applePass(event, code),
    googlePass(event, code),
    assert.rejects(googlePass(event, code), { code: 'SIGNING_BUSY' }),
  ]);
  const apple = inspectApple(archive, serial, fixture);
  const google = inspectGoogle(link, serial, fixture.publicKey, issuedAfter);
  assert.ok(apple === 'WZ1:' + code && google === apple, 'Both QR codes must match the ticket');

  await t.test('a skipped wall time and reversed interval fail without poisoning the worker', async () => {
    const skipped = { ...event, date: '2024-03-10', start: '02:15', end: '03:15' };
    await assert.rejects(applePass(skipped, code), { code: 'SIGNING_FAILED' });
    await assert.rejects(googlePass({ ...event, end: '00:15' }, code), { code: 'SIGNING_FAILED' });
    const next = randomBytes(16).toString('hex');
    const retry = await googlePass(event, next);
    assert.ok(inspectGoogle(retry, digest('sha256', next), fixture.publicKey, issuedAfter) === 'WZ1:' + next,
      'A subsequent ticket must carry its own barcode');
  });
});
