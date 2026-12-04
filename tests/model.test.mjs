import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterEvents, validateCampus } from '../public/model.js';

const sample = JSON.parse(await readFile(new URL('../public/campus.json', import.meta.url), 'utf8'));

test('the school edition validates', () => assert.deepEqual(validateCampus(sample), []));

test('schedule results use campus wall-clock order and combine campus, group and category', () => {
  assert.deepEqual(filterEvents(sample.events, { date: '2027-09-08' }).map(event => event.id),
    ['commuter-breakfast', 'studio-tour']);
  assert.deepEqual(filterEvents(sample.events, { campus: 'Arts campus', audience: 'Design students', category: 'Academic' })
    .map(event => event.id), ['studio-tour']);
  assert.ok(filterEvents(sample.events, { audience: 'Design students' }).some(event => event.audience === 'Everyone'));
});

test('reject unsafe links, unknown time zones, impossible dates, duplicate IDs and dangling features', () => {
  const invalid = structuredClone(sample);
  invalid.featuredEvent = 'not-in-schedule';
  invalid.timeZone = 'Northfield/Canada';
  invalid.startDate = '2027-02-29';
  invalid.events[0].registration = 'javascript:alert(1)';
  invalid.events[1].id = invalid.events[0].id;
  invalid.events[1].end = '06:00';
  assert.match(validateCampus(invalid).join('\n'), /time zone[\s\S]+valid first[\s\S]+valid HTTPS[\s\S]+unique lowercase[\s\S]+end time[\s\S]+featured event/i);
});

test('schedule search combines keywords, ignores case and accents, and respects filters', () => {
  const event = { ...sample.events[0], title: 'Café meetup', location: 'Student Centre' };
  const events = [event, ...sample.events.slice(1)];
  assert.deepEqual(filterEvents(events, { query: '  CAFE centre  ' }), [event]);
  assert.deepEqual(filterEvents(events, { query: 'café', date: '2027-09-08' }).map(item => item.id),
    ['commuter-breakfast']);
  assert.equal(filterEvents(events, { query: '  ' }).length, events.length);
});
