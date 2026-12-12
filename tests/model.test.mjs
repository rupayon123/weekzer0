import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterEvents, findOverlap, validateCampus } from '../public/model.js';

// These search fixtures deliberately use the original, stable Northfield schedule.
const school = async path => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
const sample = await school('examples/northfield-university.json');

test('active edition and bundled examples are valid and safe to distribute', async () => {
  const { publicEdition, eventRevision } = await import('../public/model.js');
  for (const path of ['public/campus.json', 'examples/high-school.json', 'examples/york-university.json',
    'examples/cedar-college.json', 'examples/northfield-university.json', 'examples/prom.json', 'examples/northern-prom.json',
    'examples/graduation.json', 'examples/community.json']) {
    const guide = await school(path);
    assert.deepEqual(validateCampus(guide), [], path);
    const clean = publicEdition(guide);
    const input = structuredClone(guide);
    input.organizers = ['synthetic'];
    if (input.events[0]) input.events[0].privateNotes = 'synthetic';
    assert.deepEqual(publicEdition(input), clean);
  }
  const york = await school('examples/york-university.json');
  const moved = york.events.find(e => e.previousLocation);
  assert.ok(moved && moved.location !== moved.previousLocation);
  assert.notEqual(eventRevision(moved), eventRevision({ ...moved, location: 'Updated room' }));
});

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

test('saved plans flag partial and nested overlaps, excluding self, adjacent slots and other days', () => {
  const event = sample.events[0];
  const slot = (start, end) => ({ ...event, id: 'other', start, end });
  for (const other of [slot('09:30', '10:15'), slot('10:15', '10:45'), slot('10:00', '11:00')]) {
    assert.equal(findOverlap(event, [event, other]), other);
    assert.equal(findOverlap(other, [event]), event);
  }
  assert.equal(findOverlap(event, [event, slot('09:00', '10:00'), slot('11:00', '12:00'),
    { ...slot('10:00', '11:00'), date: '2027-09-08' }]), undefined);
});

test('the availability filter compares against the entire saved plan and keeps saved conflicts visible', () => {
  const event = sample.events[0];
  const clash = { ...event, id: 'clash', category: 'Social' };
  const next = { ...event, id: 'next', start: event.end, end: '12:00', category: 'Social' };
  const events = [event, clash, next];
  const saved = new Set([event.id]);
  assert.deepEqual(filterEvents(events, { available: true, category: 'Social' }, saved), [next]);
  assert.deepEqual(filterEvents(events, { available: false }, saved), events);
  saved.add(clash.id);
  assert.deepEqual(filterEvents(events, { available: true }, saved), events);
});
