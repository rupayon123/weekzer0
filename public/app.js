import { guideURL } from './service.js';
import { applyIdentity, logoMark, coverArt } from './identity.js';
import { ticketView } from './tickets.js';
import { maker } from './maker.js';
import { openLibrary } from './library.js';
import { changes, changed, movement, planState, taskForm } from './plan.js';
import { eventStudio } from './occasion.js';
import { admissionFor, matchesAdmission, dateLabel, dateRange, filterEvents, findOverlap, orderedEvents, timeLabel, validateCampus } from './model.js';
import { element as h, icon, link } from './elements.js';
import { editor } from './editor.js';

const main = document.querySelector('main');
const header = document.querySelector('#site-header');
const footer = document.querySelector('#site-footer');
const dialog = document.querySelector('dialog');
const feedback = document.querySelector('#feedback');
const views = { home: ['Home', 'home'], schedule: ['Schedule', 'calendar'], saved: ['My plan', 'bookmark'], tickets: ['Tickets', 'flag'], guide: ['Guide', 'map'] };
const filters = { available: false, query: '', date: '', category: '', campus: '', audience: '' };
let official;
let library;
let desk;
let seed;
let makerView;
let studio;
const extras = { schools: 'Event guides', create: 'Plan an event', setup: 'Guide setup', make: 'Create', desk: 'Event desk', join: 'Event invitation', stub: 'Ticket', pass: 'Ticket' };
let campus;
let preview = false;
let opener;
let state;
const native = Boolean(window.Capacitor?.isNativePlatform());
const storagePrefix = () => 'weekzer0:' + new URL('.', location.href).pathname + ':' + (library.custom ? 'file:' : '') + campus.id + ':';
const active = () => {
  const route = location.hash.slice(1).split('/')[0];
  return Object.hasOwn(views, route) || Object.hasOwn(extras, route) ? route : 'home';
};
const action = (caption, handler, css = 'button') => h('button', { type: 'button', class: css, onclick: handler }, caption);
const sectionHeading = (title, intro) => h('div', { class: 'page-heading' },
  h('h1', { tabindex: '-1' }, title), intro && h('p', {}, intro));
function selectGuide(item) {
  preview = false;
  studio = undefined;
  official = campus = item;
  state = readState();
  clearFilters();
  editorView?.release?.();
  editorView = undefined;
  go('home');
}

function personalChange(item,remove=false) {
  const previous = state.own.filter(event => event.id !== item.id);
  if (!remove && previous.length >= 150) throw Error('Remove an activity from My plan to make room.');
  state.own = remove ? previous : [...previous,item];
  persist();
}
function planEvents() {
  return orderedEvents([...campus.events.filter(item => state.saved.has(item.id)), ...state.own]);
}
function clash(event) {
  if(matchesAdmission(campus,event)) return '';
  if(event.timeZone!==campus.timeZone) return 'This ticket is in '+event.timeZone+'. Your plan uses '+campus.timeZone+'.';
  const other=planEvents().find(item=>item.date===event.date && item.start<event.end && item.end>event.start &&
    item.id!=='personal:'+event.id && !(item.title===event.title && item.start===event.start && item.end===event.end && item.location===event.location));
  return other ? 'Overlaps with '+other.title+' at '+timeLabel(other.start)+'. You can still get the ticket.' : '';
}
function addTicket(event) {
  if(matchesAdmission(campus,event)) {
    for(const item of campus.events)state.saved.add(item.id);
    persist();
    return;
  }
  if (event.timeZone !== campus.timeZone) throw Error('The event uses a different time zone. Keep it in My tickets.');
  const existing = campus.events.find(item => ['title','date','start','end','location'].every(key => event[key] === item[key]));
  if (existing) {state.saved.add(existing.id);persist();return;}
  personalChange({id:'personal:'+event.id, category:'Ticket', title:event.title, location:event.location,
    date:event.date,start:event.start,end:event.end});
}
function roomNotes(onlySaved=false) {
  return changes(campus,state,persist,openDetails,onlySaved);
}

function readState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storagePrefix() + 'progress'));
    return planState(stored,campus);
  } catch {
    return planState(null,campus);
  }
}

function persist() {
  if (preview) return;
  try {
    localStorage.setItem(storagePrefix() + 'progress', JSON.stringify({ saved: [...state.saved], done: [...state.done], own:state.own, seen:[...state.seen] }));
  } catch {
    const warning='Storage unavailable. Changes will be lost when you switch guides or close this page.';
    feedback.textContent=warning;
    if (!header.querySelector('.storage-warning')) header.append(h('p',{class:'storage-warning',role:'alert'},warning));
  }
}

function saveButton(event, compact = true) {
  const control = action('', () => {
    const saved = state.saved.has(event.id);
    if (saved) state.saved.delete(event.id);
    else state.saved.add(event.id);
    refreshSaveControls();
    feedback.textContent = saved ? event.title + ' removed from saved events.' : event.title + ' saved.';
    persist();
    if (active() === 'saved' && !dialog.open) {
      render();
      (main.querySelector('.bookmark-button') ?? main.querySelector('h1'))?.focus();
    }
  }, compact ? 'icon-button bookmark-button' : 'button outline');
  control.dataset.save = event.id;
  control.dataset.compact = String(compact);
  control.setAttribute('aria-label', 'Save ' + event.title);
  syncSaveControl(control);
  return control;
}

function syncSaveControl(control) {
  const saved = state.saved.has(control.dataset.save);
  control.setAttribute('aria-pressed', String(saved));
  control.replaceChildren(icon(saved ? 'bookmarked' : 'bookmark'));
  if (control.dataset.compact === 'false') control.append(saved ? ' Saved' : ' Save event');
}

function refreshSaveControls() {
  document.querySelectorAll('[data-save]').forEach(syncSaveControl);
  const plan = main.querySelector('.itinerary');
  if (plan) plan.replaceWith(itinerary());
  if (filters.available && active() === 'schedule') {
    const focusId = document.activeElement?.dataset.save;
    main.querySelector('.schedule-results')?.dispatchEvent(new Event('planchange'));
    if (focusId && !dialog.open) {
      [...main.querySelectorAll('[data-save]')].find(button => button.dataset.save === focusId)?.focus();
    }
  }
}

function renderChrome() {
  applyIdentity(campus);
  const route = active();
  const brand = link('#home', logoMark(campus),
    h('span', { class: 'wordmark' }, campus.appName, h('small', {}, campus.school)));
  brand.className = 'brand';
  const nav = h('nav', { class: 'navigation', 'aria-label': 'Main navigation' },
    ...Object.entries(views).map(([id, [name, glyph]]) => {
      const item = link('#' + id, icon(glyph), h('span', {}, name));
      if (route === id || (id === 'tickets' && ['desk','join','pass','stub'].includes(route))) item.setAttribute('aria-current', 'page');
      return item;
    }));
  const schools = link('#schools', icon('settings'), h('span', {}, 'Guides'));
  schools.className = 'setup-link';
  if (route === 'schools' || route === 'setup' || route === 'create') schools.setAttribute('aria-current','page');
  header.replaceChildren(h('div', { class: 'shell topbar' }, brand, nav, schools));
  if (preview) {
    const status=h('span',{role:'status'});
    header.append(h('div', {class:'preview-bar'}, 'Previewing '+(campus.format?campus.welcome:campus.school),
      action('Back to editor',()=>go('setup'),'text-button'),
      action('Save to this device',()=>{
        try {const item=library.add(campus); if(item) selectGuide(item);}
        catch(error){status.textContent=error.message;}
      },'button outline'),status));
  }
  if (campus.demo && ['home','schedule','saved','guide'].includes(route)) {
    header.append(h('div',{class:'sample-note'},'Fictional sample',link('#schools','Explore guides'),
      link('#create','Plan your own event',icon('arrow'))));
  }
  const offline=h('div',{class:'offline-note',role:'status',id:'connection-note'},'Offline · Check with your organizer for recent changes.');
  offline.hidden=navigator.onLine;
  header.append(offline);
  const platform = native ? window.Capacitor.getPlatform() : 'web';
  const reportUrl = new URL('https://rupayon-mission-control.rupayon123.chatgpt.site/report');
  reportUrl.searchParams.set('project', 'rallyribbon');
  reportUrl.searchParams.set('source', platform);
  const report = link(reportUrl.href, icon('flag'), native ? 'Report an issue' : 'Get help');
  if (native) report.removeAttribute('target');
  footer.replaceChildren(h('div', {class:'shell bottom'},
    h('span', {}, campus.school + ' · RallyRibbon'), link('#make','Create a project'), link('#desk','Event desk'),
    link('#setup', 'Guide setup', icon('arrow-up')), report));
}

function checklist() {
  if (!campus.checklist.length) return null;
  const counter = h('span', { class: 'check-count', 'aria-live': 'polite' });
  const progress = h('progress', { max: String(campus.checklist.length), 'aria-label': 'Checklist progress' });
  const refresh = () => {
    const count = campus.checklist.filter(item => state.done.has(item.id)).length;
    progress.value = count;
    counter.textContent = count + ' of ' + campus.checklist.length;
  };
  const list = h('ul', { class: 'check-list' }, ...campus.checklist.map(item => {
    const input = h('input', { type: 'checkbox' });
    input.checked = state.done.has(item.id);
    input.addEventListener('change', () => {
      if (input.checked) state.done.add(item.id);
      else state.done.delete(item.id);
      refresh();
      persist();
    });
    return h('li', {}, h('label', {}, input, item.label));
  }));
  refresh();
  return h('section', { class: 'check-card', 'aria-labelledby': 'check-title' },
    h('div', { class: 'check-head' }, h('div', { class: 'check-icon' }, icon('clipboard')), counter),
    h('h2', { id: 'check-title' }, 'Before you go'), progress, list);
}

function eventArt(category) {
  const type = new Map([
    ['Music','headphones'], ['Arrival','flag'], ['Photos','spark'], ['Departure','route'], ['Welcome', 'speaker'], ['Campus tours', 'route'], ['Social', 'headphones'], ['Academic', 'books'],
  ]).get(category) ?? 'spark';
  return h('span', { class: 'event-art art-' + type, 'aria-hidden': 'true' }, icon(type));
}

function row(event, showEndTime = false, overlap) {
  const own=event.id.startsWith('personal:');
  const title = action(event.title, e => own ? editPersonal(event,e.currentTarget) : openDetails(event, e.currentTarget), 'event-title');
  return h('li', { class: 'event-row' }, eventArt(event.category),
    h('div', { class: 'event-time' },
      h('time', { datetime: event.date + 'T' + event.start }, timeLabel(event.start)),
      showEndTime && h('span', {}, h('span', { class: 'time-divider' }, ' – '), h('time', { datetime: event.date + 'T' + event.end }, timeLabel(event.end)))),
    h('div', { class: 'event-body' }, h('span', { class: 'event-category' }, event.category), title,
      h('span', { class: 'event-location' }, icon('pin'), event.location),
      changed(event) && h('span',{class:'update-tag'},event.previousLocation?'New venue':'Updated'),
      overlap && h('span', { class: 'overlap' }, 'Overlaps with ' + overlap.title)),
    own ? action('Edit', e=>editPersonal(event,e.currentTarget),'text-button') : saveButton(event));
}

function admitButton(label) {
  return action(label,()=>{
    seed=admissionFor(campus);
    if(dialog.open) dialog.close();
    go('desk');
  },'button outline');
}

function home() {
  const entry=admissionFor(campus);
  const agenda = orderedEvents(campus.events);
  const firstDay = agenda.filter(event => event.date === agenda[0]?.date).slice(0, entry ? agenda.length : 3);
  const spotlight = entry ? null : agenda.find(event => event.id === campus.featuredEvent) ?? agenda[0];
  const schedule = link('#schedule', entry ? 'See schedule' : 'Find an event', icon('arrow'));
  schedule.className = 'button primary';
  return [
    roomNotes(),
    campus.id==='northern-vogue-sample' && campus.demo && library.samplesIncluded &&
      h('aside',{class:'rr-concept'},link('./northern.html#from-guide','Try the magazine cover and practice pass',icon('arrow'))),
    h('section', { class: 'hero' },
      h('div', { class: 'hero-copy' },
        h('p', { class: 'eyebrow' }, icon('spark'), campus.edition),
        h('h1', { tabindex: '-1' }, campus.welcome),
        h('p', { class: 'hero-intro' }, campus.intro),
        h('div', { class: 'hero-actions' }, schedule, !preview && link('#tickets','My tickets',icon('flag'))),
        h('p', { class: 'week-dates' }, icon('calendar'), dateRange(campus.startDate, campus.endDate)),
        entry && h('p',{class:'rr-place'},icon('pin'),entry.location+' · '+timeLabel(entry.start)+' – '+timeLabel(entry.end))),
      coverArt(campus)),
    entry && h('section',{class:'rr-entry'},h('div',{},
      h('strong',{},campus.format==='prom'?'One ticket for the evening':'Admission'),
      h('p',{},campus.demo?'Sample only. An invitation is separate from an entry pass.':
        campus.entryLink?'Use the registration link to request your pass.':'Check with your host for entry arrangements.')),
      !preview && campus.entryLink && registrationLink(campus.entryLink),
      !preview && admitButton('Set up admission')),
    !preview && h('div',{class:'quick-tools'},link('#create',icon('spark'),'Plan an event'),
      link('#desk',icon('flag'),'Event desk'),link('#setup',icon('settings'),'Edit guide')),
    h('div', { class: 'home-lower' },
      h('section', { class: 'agenda', 'aria-labelledby': 'agenda-title' },
        h('div', { class: 'section-head' }, h('h2', { id: 'agenda-title' }, entry?'Event schedule':'Highlights'), link('#schedule', 'Full schedule', icon('arrow'))),
        spotlight && h('div', { class: 'featured' }, h('div', { class: 'featured-icon' }, icon('flag')),
          h('div', {}, h('p', { class: 'event-category' }, 'Featured event'),
            action(spotlight.title, e => openDetails(spotlight, e.currentTarget), 'event-title'),
            h('p', { class: 'event-location' }, dateLabel(spotlight.date, { month: 'short', day: 'numeric' }) + ' · ' + timeLabel(spotlight.start) + ' · ' + spotlight.location)),
          saveButton(spotlight)),
        firstDay.length
          ? h('ul', { class: 'event-list' }, ...firstDay.filter(event => event.id !== spotlight?.id).map(event => row(event)))
          : h('p', { class: 'empty' }, 'The schedule will appear when your host adds events.')),
      checklist()),
  ];
}

function clearFilters() {
  for (const key of Object.keys(filters)) filters[key] = key === 'available' ? false : '';
}

function eventDays(events, showConflicts = false) {
  const days = new Map();
  for (const event of events) {
    if (!days.has(event.date)) days.set(event.date, []);
    days.get(event.date).push(event);
  }
  return [...days].map(([date, items]) => h('section', { class: 'schedule-day' },
    h('h2', {}, dateLabel(date, { weekday: 'long', month: 'long', day: 'numeric' })),
    h('ul', { class: 'event-list' }, ...items.map(event => row(event, true, showConflicts && findOverlap(event, items))))));
}

function itinerary() {
  const events = planEvents();
  const planLink = link('#saved', 'My plan', icon('arrow'));
  const ticket = h('div', { class: 'ticket', 'aria-hidden': 'true' },
    icon('spark'), h('span', {}, campus.appName), icon('bookmark'));
  return h('aside', { class: 'itinerary', 'aria-label': 'Personal schedule' },
    h('div', { class: 'plan-heading' }, planLink, h('span', {}, events.length + ' saved')),
    events.length ? h('ol', {}, ...events.slice(0, 4).map(event => {
      const overlap = findOverlap(event, events);
      return h('li', {}, h('span', {}, dateLabel(event.date, { weekday: 'short', month: 'short', day: 'numeric' }),
        ' · ', timeLabel(event.start)), h('strong', {}, event.title),
        overlap && h('span', { class: 'overlap' }, 'Overlaps with ' + overlap.title));
    })) : h('div', { class: 'empty-plan' }, ticket,
      h('strong', {}, 'Make your plan'),
      h('p', {}, 'Bookmark an event to add it to your plan on this device.')),
    events.length > 4 && link('#saved', 'See all ' + events.length + ' events'));
}

function schedule() {
  const entry=admissionFor(campus);
  const list = h('div', { class: 'schedule-results' });
  const count = h('p', { class: 'quiet', role: 'status' });
  const controls = h('div', { class: 'filters' });
  const search = h('input', { id: 'schedule-search', type: 'search', placeholder: 'Search events',
    autocomplete: 'off', enterkeyhint: 'search' });
  search.value = filters.query;
  search.addEventListener('input', () => {
    filters.query = search.value;
    update();
  });
  const searchBox = h('div', { class: 'schedule-search', role: 'search', 'aria-label': 'Event schedule' },
    h('label', { for: 'schedule-search', class: 'sr-only' }, 'Search events'),
    h('div', { class: 'search-field' }, icon('search'), search));
  const dates = [...new Set(orderedEvents(campus.events).map(event => event.date))];
  const field = (key, label, choices) => {
    const select = h('select', { id: 'filter-' + key },
      h('option', { value: '' }, 'All'),
      ...choices.map(([value, caption]) => h('option', { value }, caption)));
    select.value = filters[key];
    select.addEventListener('change', () => {
      filters[key] = select.value;
      update();
    });
    return h('label', { class: 'filter' }, label, select);
  };
  const values = key => [...new Set(campus.events.map(event => event[key]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b)).map(value => [value, value]);
  const days = h('div', { class: 'day-picker', role: 'group', 'aria-label': 'Schedule dates' });
  if (dates.length > 1 && dates.length <= 7) {
    for (const date of ['', ...dates]) {
      const day = action(date ? dateLabel(date, { weekday: 'short' }) : 'All', () => {
        filters.date = date;
        update();
      }, 'day-choice');
      day.dataset.date = date;
      day.append(h('strong', {}, date ? dateLabel(date, { month: 'short', day: 'numeric' }) : 'Days'));
      days.append(day);
    }
  } else if (dates.length > 7) {
    controls.append(field('date', 'Days', dates.map(value => [value,
      dateLabel(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })])));
  }
  controls.append(field('category', 'Categories', values('category')));
  if (values('campus').length > 1) controls.append(field('campus', 'Sites', values('campus')));
  const groups = values('audience').filter(([value]) => value !== 'Everyone');
  if (groups.length) controls.append(field('audience', 'Groups', groups));

  const available = h('input', { type: 'checkbox' });
  available.checked = filters.available;
  available.addEventListener('change', () => {
    filters.available = available.checked;
    update();
  });
  const panel = h('div', { class: 'filter-panel', id: 'filter-panel', hidden: '' }, controls,
    h('label', { class: 'checkbox' }, available, 'Hide unsaved events that overlap my plans'));
  const toggle = action('', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  }, 'button outline');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', panel.id);
  const reset = action('Reset', () => {
    clearFilters();
    available.checked = false;
    search.value = '';
    controls.querySelectorAll('select').forEach(select => { select.value = ''; });
    update();
    search.focus();
  }, 'text-button');
  function update() {
    const applied = [...controls.querySelectorAll('select')].filter(select => select.value);
    const total = applied.length + Number(filters.available);
    toggle.replaceChildren(icon('settings'), total ? 'Filters (' + total + ')' : 'Filters');
    reset.hidden = !Object.values(filters).some(Boolean);
    for (const day of days.children) day.setAttribute('aria-pressed', String(day.dataset.date === filters.date));
    const matches = filterEvents(campus.events, filters, state.saved).filter(event =>
      !filters.available || state.saved.has(event.id) || !findOverlap(event,state.own));
    count.textContent = matches.length + (matches.length === 1 ? ' event' : ' events') + ' · ' + campus.timeZone +
      (filters.available ? ' · Fits my plan' : '') + applied.map(select => ' · ' + select.selectedOptions[0].textContent).join('');
    const sections = eventDays(matches);
    list.replaceChildren(...(sections.length ? sections : [h('div', { class: 'empty' },
      h('h2', {}, 'No events match'),
      h('p', {}, 'Try another keyword or clear the filters.'),
      action('Clear filters', () => reset.click(), 'button outline'))]));
  }
  update();
  list.addEventListener('planchange', update);
  const heading = h('div', { class: 'schedule-banner' },
    h('div', { class: 'banner-copy' },
      h('div', { class: 'eyebrow' }, icon('spark'), campus.edition),
      h('h1', { tabindex: '-1' }, 'What’s ', h('em', {}, 'on')),
      h('p', {}, icon('calendar'), dateRange(campus.startDate, campus.endDate)),
        entry && h('p',{class:'rr-place'},icon('pin'),entry.location+' · '+timeLabel(entry.start)+' – '+timeLabel(entry.end))),
    coverArt(campus));
  return [heading, roomNotes(), h('div', { class: 'planner' },
    h('div', { class: 'agenda' }, days.childElementCount ? days : null,
      h('div', { class: 'schedule-tools' }, searchBox, toggle), panel,
      h('div', { class: 'match-count' }, count, reset), list), itinerary())];
}

function editPersonal(item,trigger) {
  opener=trigger;
  const finish = remove => {
    if (remove && !confirm('Remove this activity from your personal plan?')) return;
    if (remove) personalChange(item,true);
    dialog.close();
    render(true);
  };
  dialog.replaceChildren(h('div',{class:'detail-top'},h('h2',{id:'detail-title'},item?'Edit activity':'Add an activity'),
    action('Cancel',()=>dialog.close(),'text-button')),taskForm(campus,state,updated=>{
      personalChange(updated); finish(false);
    },item));
  if(item)dialog.append(action('Remove activity',()=>finish(true),'text-button'));
  dialog.showModal();
  dialog.querySelector('input').focus();
}

function saved() {
  const events = planEvents();
  return [sectionHeading('My plan', 'Activities, tickets and saved events on this device · '+campus.timeZone),
    h('div',{class:'school-tools'},action('Add an activity', e=>editPersonal(null,e.currentTarget),'button primary'),
      link('#tickets','My tickets',icon('arrow'))),
    roomNotes(true),
    events.length ? h('div',{class:'personal-timeline'}, ...eventDays(events, true))
      : h('div', { class: 'empty' }, icon('bookmark'), h('h2', {}, 'Your plan is open'),
        h('p', {}, 'Add your own activity or save one from the schedule.'), link('#schedule', 'Browse the schedule', icon('arrow')))];
}

function guide() {
  const locations = new Map();
  for (const event of orderedEvents(campus.events)) {
    const key = (event.campus ?? '') + '\u0000' + event.location;
    const prior = locations.get(key);
    if (!prior || (!prior.directions && event.directions)) locations.set(key, event);
  }
  return [sectionHeading('Event guide', 'Check locations and get ready before you go.'),
    h('div',{class:'quick-tools'},link('#schools','Switch guides'),link('#make','Create a project'),link('#desk','Event desk'),link('#setup','Guide setup')),
    h('div', { class: 'guide-layout' },
      h('section', { class: 'map-panel' }, h('h2', {}, 'Event locations'),
        locations.size ? h('ul', { class: 'location-list' }, ...[...locations.values()].map(event =>
          h('li', {}, icon('pin'), h('div', {}, h('strong', {}, event.location), h('small', {}, event.campus ?? campus.school)),
            event.directions && link(event.directions, 'Directions', icon('arrow-up'))))) : h('p', {}, 'Locations will appear when the schedule is published.')),
      checklist()),
    campus.resources.length > 0 && h('section', { class: 'map-panel resource-panel' },
      h('h2', {}, 'Useful links'), h('ul', { class: 'location-list' },
        ...campus.resources.map(resource => h('li', {}, link(resource.url, resource.label, icon('arrow-up')))))),
    !native && h('section', { class: 'map-panel resource-panel' }, h('h2', {}, 'Install the guide'),
      h('p', {}, 'On iPhone, open Safari, tap Share, then Add to Home Screen. On Android, open the Chrome menu and choose Install app or Add to Home screen.'))];
}

function registrationLink(url) {
  const target=new URL(url);
  const here=new URL(guideURL || location.href);
  if(target.origin===here.origin && target.pathname===here.pathname && /^#join\/[a-f0-9]{32}$/.test(target.hash)) {
    return action('Get a ticket',()=>{if(dialog.open)dialog.close();location.hash=target.hash;},'button primary');
  }
  return link(url,'Register',icon('arrow-up'));
}

function openDetails(event, control) {
  opener = control;
  opener.dataset.event = event.id;
  const overlap = findOverlap(event, planEvents());
  dialog.replaceChildren(h('div', { class: 'detail-top' },
    h('p', { class: 'event-category' }, event.category),
    action(icon('close'), () => dialog.close(), 'icon-button close-button')),
  h('h2', { id: 'detail-title', tabindex: '-1' }, event.title),
  h('dl', { class: 'detail-facts' },
    h('dt', {}, 'When'), h('dd', {}, dateLabel(event.date, { weekday: 'long', month: 'long', day: 'numeric' }) + ' · ' +
      timeLabel(event.start) + '–' + timeLabel(event.end) + ' (' + campus.timeZone + ')'),
    h('dt', {}, 'Where'), h('dd', {}, event.campus ? event.location + ' · ' + event.campus : event.location),
    h('dt', {}, 'Who'), h('dd', {}, event.audience ?? 'Everyone')),
  changed(event) && movement(event),
  h('p', {}, event.description),
  overlap && h('p', { class: 'overlap' }, 'Overlaps with ' + overlap.title + ' in your saved events.'),
  event.accessibility && h('div', { class: 'access-note' }, h('strong', {}, 'Accessibility'), h('p', {}, event.accessibility)),
  h('div', { class: 'detail-actions' }, saveButton(event, false),
    event.directions && link(event.directions, 'Get directions', icon('arrow-up')),
    event.registration && registrationLink(event.registration)),
    !preview && !campus.format && action('Create tickets for this event',()=>{
      seed=event;dialog.close();go('desk');
    },'text-button'),
    campus.format && h('p',{class:'quiet'},'Part of '+campus.welcome+'. Check the event guide for admission details.'));
  dialog.querySelector('.close-button').setAttribute('aria-label', 'Close event details');
  dialog.showModal();
  dialog.querySelector('h2').focus();
}

dialog.addEventListener('close', () => {
  if (active() === 'saved' && (opener === undefined || !opener.isConnected ||
      ![...main.querySelectorAll('[data-save]')].every(button => state.saved.has(button.dataset.save)))) {
    render();
    main.querySelector('h1')?.focus();
  } else if (opener?.isConnected) opener.focus();
  else if (active() === 'schedule') {
    const restored = [...main.querySelectorAll('[data-save]')].find(button => button.dataset.save === opener?.dataset.event);
    (restored?.closest('.event-row')?.querySelector('.event-title') ?? main.querySelector('h1'))?.focus();
  }
});

let editorView;
function getEditor() {
  editorView ??= editor(official, updated => {
    preview=true;
    campus=updated;
    state=planState(null,campus);
    clearFilters();
    go('home');
  },{examples:library.examples,native});
  return editorView;
}

function draftListing(event, registration) {
  if (getEditor().addListing(event,registration)) go('setup');
}
function go(route) {
  if (active() === route) render(true);
  else location.hash = route;
}

function render(focusHeading = false) {
  desk?.dispose();
  desk = null;
  const route = active();
  if (preview && ['schools','setup','create','tickets','join','desk','stub','pass','make'].includes(route)) {
    preview = false;
    campus = official;
    state = readState();
    clearFilters();
  }
  renderChrome();
  let content;
  if (route === 'create') {
    studio ??= eventStudio({native,initial:campus.format,
      vogue:location.hash==='#create/vogue'||campus.id==='northern-vogue-sample'||campus.themeIdea==='Vogue',onEdit:data=>{
      if(getEditor().startOccasion(data)) go('setup');
    }});
    content=[studio];
  } else if (route === 'setup') {
    getEditor();
    content = [editorView];
  } else if (route==='schools') content=[library.page(selectGuide)];
  else if (route==='make') content=[makerView ??= maker(native)];
  else if (['tickets','desk','join','stub','pass'].includes(route)) {
    desk=ticketView({campus,native,seed,addToPlan:addTicket,clash,draftListing});
    seed=undefined;
    content=[desk.node];
  } else content = ({ home, schedule, saved, guide })[route]?.() ?? home();
  main.className = 'shell ' + (route === 'home' ? 'home-page' : 'inner-page');
  main.replaceChildren(...content.filter(Boolean));
  document.title = (route === 'home' ? (campus.format?campus.welcome:campus.school) : extras[route] ?? views[route][0]) + ' · ' + campus.appName;
  if (focusHeading) {
    main.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

async function start() {
  try {
    const response = await fetch('./campus.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Guide data could not be downloaded.');
    official = await response.json();
    const errors = validateCampus(official);
    if (errors.length) throw new Error(errors[0]);
    library=await openLibrary(official);
    campus=official=library.selected;
    state = readState();
    render();
    for(const name of ['online','offline']) window.addEventListener(name,()=>{
      const item=document.querySelector('#connection-note');
      if(item) item.hidden=navigator.onLine;
    });
    window.addEventListener('hashchange', () => { if (location.hash !== '#main') render(true); });
    if (!native && 'serviceWorker' in navigator) {
      const hadWorker=Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(hadWorker && !document.querySelector('#fresh-version')) {
          const note=h('aside',{id:'fresh-version',class:'preview-bar',role:'status'},'A newer guide is available. ',
            action('Reload guide',()=>location.reload(),'text-button'));
          header.before(note);
        }
      });
      navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline mode could not be enabled.', error));
    }
  } catch (error) {
    main.replaceChildren(h('div', { class: 'empty', role: 'alert' },
      h('h1', {}, 'The guide could not load'), h('p', {}, error.message), action('Try again', start)));
  }
}

start();
