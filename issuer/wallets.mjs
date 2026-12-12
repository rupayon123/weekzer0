import { createHash, createPrivateKey, sign } from 'node:crypto';
import { constants, accessSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const defaultIcon = new URL('../public/assets/icon-192.png', import.meta.url);
const hexId = /^[a-f0-9]{32}$/;

function publicOrigin() {
  const value = process.env.WZ_ORIGIN;
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.origin === value) return url.origin;
  } catch {
    return undefined;
  }
}

function readableFile(path) {
  if (!path) return false;
  try {
    accessSync(path, constants.R_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function appleConfig() {
  const {
    WZ_APPLE_PASS_TYPE_ID: passTypeIdentifier,
    WZ_APPLE_TEAM_ID: teamIdentifier,
    WZ_APPLE_WWDR_FILE: wwdrFile,
    WZ_APPLE_SIGNER_CERT_FILE: certFile,
    WZ_APPLE_SIGNER_KEY_FILE: keyFile,
    WZ_APPLE_SIGNER_KEY_PASSPHRASE: signerKeyPassphrase,
    WZ_APPLE_ICON_FILE: iconFile,
  } = process.env;
  const icon = iconFile || defaultIcon;
  if (!publicOrigin() || !passTypeIdentifier?.startsWith('pass.') || !/^[A-Z0-9]{10}$/.test(teamIdentifier ?? '')
    || ![wwdrFile, certFile, keyFile, icon].every(readableFile)) return undefined;
  return { passTypeIdentifier, teamIdentifier, wwdrFile, certFile, keyFile, signerKeyPassphrase, icon };
}

function googleConfig() {
  const origin = publicOrigin();
  const {
    WZ_GOOGLE_ISSUER_ID: issuerId,
    WZ_GOOGLE_SERVICE_ACCOUNT_FILE: keyFile,
  } = process.env;
  if (!origin || !/^\d+$/.test(issuerId ?? '') || !readableFile(keyFile)) return undefined;
  return { origin, issuerId, keyFile };
}

export function walletOptions() {
  return { apple: Boolean(appleConfig()), google: Boolean(googleConfig()) };
}

function parsedOffset(value) {
  if (value === 'GMT') return '+00:00';
  return /^GMT([+-]\d{2}:\d{2})$/.exec(value)?.[1];
}

function localDateTime(format, date, clock) {
  const wallTime = `${date}T${clock}:00`;
  const approximateTime = Date.parse(`${wallTime}Z`);
  const parts = time => Object.fromEntries(format.formatToParts(time).map(({ type, value }) => [type, value]));
  // Sample both sides of the date so an offset change near midnight is covered.
  const offsets = new Set([-36, 0, 36].map(hours =>
    parsedOffset(parts(approximateTime + hours * 3_600_000).timeZoneName)));
  const matches = [];
  for (const offset of offsets) {
    if (!offset) continue;
    const iso = wallTime + offset;
    const instant = Date.parse(iso);
    const { year, month, day, hour, minute, second } = parts(instant);
    if (`${year.padStart(4, '0')}-${month}-${day}T${hour}:${minute}:${second}` === wallTime) {
      matches.push({ iso, instant });
    }
  }
  // When clocks fall back, use the first occurrence of a repeated wall time.
  const match = matches.sort((left, right) => left.instant - right.instant)[0];
  if (!match) throw new RangeError('An event time does not exist in its selected time zone.');
  return match;
}

function ticketData(event, code) {
  if (!hexId.test(event.id) || !hexId.test(code)) throw new TypeError('Invalid event or ticket identifier.');
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: event.timeZone,
    timeZoneName: 'longOffset',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const start = localDateTime(format, event.date, event.start);
  const end = localDateTime(format, event.date, event.end);
  if (end.instant <= start.instant) throw new RangeError('The event must end after it starts.');
  return {
    start: start.iso,
    end: end.iso,
    barcode: `WZ1:${code}`,
    serial: createHash('sha256').update(code).digest('hex'),
  };
}

const dateField = (key, label, value) => ({
  key, label, value, dateStyle: 'PKDateStyleMedium', timeStyle: 'PKDateStyleShort', ignoresTimeZone: true,
});

export async function applePass(event, code) {
  const config = appleConfig();
  if (!config) throw new Error('Apple Wallet is not configured.');
  const ticket = ticketData(event, code);
  const [passkit, wwdr, signerCert, signerKey, icon] = await Promise.all([
    import('passkit-generator'),
    readFile(config.wwdrFile),
    readFile(config.certFile),
    readFile(config.keyFile),
    readFile(config.icon),
  ]);
  const PKPass = passkit.PKPass ?? passkit.default?.PKPass;
  const pass = new PKPass({ 'icon.png': icon }, {
    wwdr, signerCert, signerKey, signerKeyPassphrase: config.signerKeyPassphrase,
  }, {
    passTypeIdentifier: config.passTypeIdentifier,
    teamIdentifier: config.teamIdentifier,
    serialNumber: ticket.serial,
    organizationName: event.school,
    description: event.title,
    logoText: event.school,
    foregroundColor: 'rgb(255, 255, 255)',
    backgroundColor: 'rgb(42, 28, 108)',
    labelColor: 'rgb(231, 225, 250)',
  });
  pass.type = 'eventTicket';
  pass.primaryFields.push({ key: 'event', label: 'Event', value: event.title });
  pass.secondaryFields.push(dateField('start', 'Starts', ticket.start));
  pass.auxiliaryFields.push({ key: 'venue', label: 'Location', value: event.location });
  pass.backFields.push(dateField('end', 'Ends', ticket.end),
    { key: 'zone', label: 'Event time zone', value: event.timeZone });
  pass.setBarcodes({ format: 'PKBarcodeFormatQR', message: ticket.barcode, messageEncoding: 'iso-8859-1' });
  return pass.getAsBuffer();
}

const localized = value => ({ defaultValue: { language: 'en-CA', value } });
const encodeClaim = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export async function googlePass(event, code) {
  const config = googleConfig();
  if (!config) throw new Error('Google Wallet is not configured.');
  const ticket = ticketData(event, code);
  const account = JSON.parse(await readFile(config.keyFile, 'utf8'));
  if (account?.type !== 'service_account' || typeof account.client_email !== 'string' || !account.client_email
    || typeof account.private_key !== 'string') throw new Error('Invalid Google Wallet service account.');
  const key = createPrivateKey(account.private_key);
  if (key.asymmetricKeyType !== 'rsa') throw new Error('Google Wallet requires an RSA service account key.');

  const classId = `${config.issuerId}.wz_event_${event.id}`;
  const eventClass = {
    id: classId,
    issuerName: event.school,
    reviewStatus: 'UNDER_REVIEW',
    eventName: localized(event.title),
    venue: { name: localized(event.location) },
    dateTime: { start: ticket.start, end: ticket.end },
  };
  const eventTicket = {
    id: `${config.issuerId}.wz_ticket_${ticket.serial}`,
    classId,
    state: 'ACTIVE',
    barcode: { type: 'QR_CODE', value: ticket.barcode },
  };
  const claims = {
    iss: account.client_email,
    aud: 'google',
    typ: 'savetowallet',
    iat: Math.floor(Date.now() / 1000),
    origins: [config.origin],
    payload: { eventTicketClasses: [eventClass], eventTicketObjects: [eventTicket] },
  };
  const unsigned = `${encodeClaim({ alg: 'RS256', typ: 'JWT' })}.${encodeClaim(claims)}`;
  const signature = sign('RSA-SHA256', Buffer.from(unsigned), key).toString('base64url');
  return `https://pay.google.com/gp/v/save/${unsigned}.${signature}`;
}
