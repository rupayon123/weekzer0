const text = (value, limit = 160) =>
  typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= limit;
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 64;
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === value;
};
const time = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const https = value => {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
};
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const hexColour = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const rasterDataUrl = (value, limit) => {
  if (!text(value, limit)) return false;
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+)(={0,2})$/i.exec(value);
  if (!match) return false;
  const [, payload, padding] = match;
  return padding ? payload.length % 4 === 4 - padding.length : payload.length % 4 !== 1;
};

export function validateCampus(campus) {
  if (!record(campus)) return ['Guide data must be a JSON object.'];
  const errors = [];
  const check = (condition, message) => { if (!condition) errors.push(message); };
  check(campus.version === 1, 'Use guide file version 1.');
  check(slug(campus.id), 'Edition ID must use lowercase letters, numbers and hyphens.');
  for (const [key, label, limit] of [
    ['appName', 'App name', 36], ['school', 'Host name', 80], ['edition', 'Edition label', 70], ['welcome', 'Welcome headline', 90], ['intro', 'Introduction', 250],
  ]) check(text(campus[key], limit), label + ' is required (up to ' + limit + ' characters).');
  check(typeof campus.demo === 'boolean', 'Choose whether this is a demo edition.');
  check(hexColour(campus.accent), 'Use a six-digit hex accent colour.');
  check(campus.kind === undefined || ['school', 'college', 'university', 'group', 'personal'].includes(campus.kind),
    'Choose a host type from the list.');
  check(campus.format === undefined || ['prom','graduation','community','party','wedding','meetup','sport','fundraiser','custom'].includes(campus.format),
    'Choose an occasion from the list.');
  check(campus.venue === undefined || text(campus.venue,100), 'Use a venue of up to 100 characters.');
  check(campus.entryLink === undefined || (https(campus.entryLink) && Boolean(campus.format)), 'Use a valid HTTPS registration link for a single occasion.');
  if (campus.format) {
    check(campus.startDate === campus.endDate && Boolean(campus.events?.length) && text(campus.venue,100),
      'An occasion needs a venue, a single date and at least one activity. Clear the occasion type for a multi-day guide.');
  }
  check(campus.themeIdea === undefined || text(campus.themeIdea, 240),
    'Use 1–240 characters for the theme idea.');
  for (const key of ['ink', 'paper']) {
    check(campus[key] === undefined || hexColour(campus[key]), 'Use a six-digit hex colour for ' + key + '.');
  }
  for (const [key, limit] of [['logo', 160_000], ['cover', 640_000]]) {
    check(campus[key] === undefined || rasterDataUrl(campus[key], limit),
      'Use an inline PNG, JPEG or WebP for ' + key + ' (up to ' + limit + ' characters).');
  }
  try {
    if (!text(campus.timeZone)) throw new Error();
    new Intl.DateTimeFormat('en', { timeZone: campus.timeZone });
  } catch {
    errors.push('Enter a valid time zone such as America/Toronto.');
  }
  check(date(campus.startDate) && date(campus.endDate) && campus.startDate <= campus.endDate,
    'Enter a valid first and last date in order.');

  const eventIds = new Set();
  check(Array.isArray(campus.events) && campus.events.length <= 500, 'Use an events list with at most 500 entries.');
  if (Array.isArray(campus.events)) campus.events.forEach((event, index) => {
    const label = 'Event ' + (index + 1);
    if (!record(event)) { errors.push(label + ' must be an object.'); return; }
    const checkEvent = (condition, message) => check(condition, label + ': ' + message);
    checkEvent(slug(event.id) && !eventIds.has(event.id), 'Use a unique lowercase event ID.');
    eventIds.add(event.id);
    for (const [key, limit] of [['title', 100], ['category', 45], ['location', 100], ['description', 1200]]) {
      checkEvent(text(event[key], limit), key + ' is required (up to ' + limit + ' characters).');
    }
    checkEvent(date(event.date) && event.date >= campus.startDate && event.date <= campus.endDate,
      'The date must fall within the guide dates.');
    checkEvent(time(event.start) && time(event.end) && event.end > event.start, 'Use an end time after the start time.');
    for (const [key, limit] of [
      ['campus', 70], ['audience', 70], ['accessibility', 350], ['previousLocation', 100], ['changeNote', 240],
    ]) {
      checkEvent(event[key] === undefined || text(event[key], limit), key + ' must be 1–' + limit + ' characters.');
    }
    for (const key of ['directions', 'registration']) {
      checkEvent(event[key] === undefined || https(event[key]), key + ' must use a valid HTTPS link.');
    }
  });
  check(campus.featuredEvent === undefined || eventIds.has(campus.featuredEvent), 'The featured event must be in the schedule.');

  for (const key of ['checklist', 'resources']) {
    const ids = new Set();
    const entries = campus[key];
    check(Array.isArray(entries) && entries.length <= 30, 'Use a ' + key + ' list with at most 30 entries.');
    if (!Array.isArray(entries)) continue;
    entries.forEach((item, index) => {
      const label = key + ' entry ' + (index + 1);
      if (!record(item)) { errors.push(label + ' must be an object.'); return; }
      check(text(item.label, 120), label + ' needs a label.');
      if (key === 'checklist') {
        check(slug(item.id) && !ids.has(item.id), label + ' needs a unique lowercase ID.');
        ids.add(item.id);
      } else {
        check(https(item.url), label + ' needs a valid HTTPS link.');
      }
    });
  }
  return errors;
}

// The door opens at the first activity and closes after the last. Keep admission
// out of the activity list so guests never see a conflict with their own pass.
export function admissionFor(guide) {
  if (!guide.format || !guide.venue || !guide.events.length || guide.startDate !== guide.endDate) return null;
  return {
    school: guide.school, title: guide.welcome, location: guide.venue, date: guide.startDate,
    timeZone: guide.timeZone, start: guide.events.map(item=>item.start).sort()[0],
    end: guide.events.map(item=>item.end).sort().at(-1),
  };
}

export function matchesAdmission(guide, ticket) {
  const admission=admissionFor(guide);
  return Boolean(admission && Object.keys(admission).every(key=>admission[key]===ticket[key]));
}

export function eventRevision(event) {
  return JSON.stringify([
    event.date, event.start, event.end, event.location, event.directions,
    event.previousLocation, event.changeNote, event.campus,
  ]);
}

export function orderedEvents(events) {
  return [...events].sort((a, b) =>
    a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

export function filterEvents(events, filters, savedIds = new Set()) {
  const plan = filters.available ? events.filter(event => savedIds.has(event.id)) : [];
  const terms = searchText(filters.query ?? '').split(/\s+/).filter(Boolean);
  return orderedEvents(events).filter(event =>
    (!filters.date || event.date === filters.date) &&
    (!filters.category || event.category === filters.category) &&
    (!filters.campus || event.campus === filters.campus) &&
    (!filters.audience || event.audience === filters.audience || !event.audience || event.audience === 'Everyone') &&
    (!terms.length || matchesSearch(event, terms)) &&
    (!plan.length || savedIds.has(event.id) || !findOverlap(event, plan)));
}

function searchText(value) {
  return value.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
}

function matchesSearch(event, terms) {
  const searchable = searchText([event.title, event.category, event.location, event.campus, event.audience].join(' '));
  return terms.every(term => searchable.includes(term));
}

export const dateLabel = (value, options) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', ...options }).format(new Date(value + 'T12:00:00Z'));

export const timeLabel = value =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' })
    .format(new Date('2000-01-01T' + value + ':00Z'));

export const dateRange = (start, end) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })
    .formatRange(new Date(start + 'T12:00:00Z'), new Date(end + 'T12:00:00Z'));

// Validated editions use zero-padded local times and same-day events.
export function findOverlap(event, candidates) {
  return candidates.find(other => other.id !== event.id && other.date === event.date &&
    other.start < event.end && event.start < other.end);
}

// Export only fields used by the public guide. Extra properties from an imported
// source must never travel into a public build, device library or cached bundle.
export function publicEdition(source) {
  const keep=(record,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(record,key)).map(key=>[key,record[key]]));
  return {
    ...keep(source,['version','id','kind','appName','school','edition','demo','timeZone','startDate','endDate',
      'welcome','intro','accent','ink','paper','themeIdea','logo','cover','featuredEvent','format','venue','entryLink']),
    events:source.events.map(event=>keep(event,['id','title','date','start','end','category','campus','audience',
      'location','description','accessibility','directions','registration','previousLocation','changeNote'])),
    checklist:source.checklist.map(task=>keep(task,['id','label'])),
    resources:source.resources.map(resource=>keep(resource,['label','url'])),
  };
}
