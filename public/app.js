import { dateLabel, dateRange, filterEvents, orderedEvents, timeLabel, validateCampus } from './model.js';
import { element as h, icon, link } from './elements.js';
import { editor } from './editor.js';

const main = document.querySelector('main');
const header = document.querySelector('#site-header');
const footer = document.querySelector('#site-footer');
const dialog = document.querySelector('dialog');
const feedback = document.querySelector('#feedback');
const views = { home: ['Home', 'home'], schedule: ['Schedule', 'calendar'], saved: ['Saved', 'bookmark'], guide: ['Campus guide', 'map'] };
const filters = { query: '', date: '', category: '', campus: '', audience: '' };
let official;
let campus;
let preview = false;
let opener;
let state;
const native = Boolean(window.Capacitor?.isNativePlatform());
const storagePrefix = () => 'weekzer0:' + new URL('.', location.href).pathname + ':' + campus.id + ':';
const active = () => {
  const route = location.hash.slice(1);
  return Object.hasOwn(views, route) || route === 'setup' ? route : 'home';
};
const action = (caption, handler, css = 'button') => h('button', { type: 'button', class: css, onclick: handler }, caption);
const sectionHeading = (title, intro) => h('div', { class: 'page-heading' },
  h('h1', { tabindex: '-1' }, title), intro && h('p', {}, intro));
const titleCase = value => value[0].toUpperCase() + value.slice(1);

function readState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storagePrefix() + 'progress'));
    return { saved: new Set(Array.isArray(stored?.saved) ? stored.saved : []), done: new Set(Array.isArray(stored?.done) ? stored.done : []) };
  } catch {
    return { saved: new Set(), done: new Set() };
  }
}

function persist() {
  if (preview) return;
  try {
    localStorage.setItem(storagePrefix() + 'progress', JSON.stringify({ saved: [...state.saved], done: [...state.done] }));
  } catch {
    feedback.textContent = 'Your browser blocked storage. Changes are available until you close this guide.';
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
  if (control.dataset.compact === 'false') control.append(' Save event');
}

function refreshSaveControls() {
  document.querySelectorAll('[data-save]').forEach(syncSaveControl);
}

function reportLink() {
  const platform = native ? window.Capacitor.getPlatform() : 'web';
  const reportUrl = new URL('https://rupayon-mission-control.rupayon123.chatgpt.site/report');
  reportUrl.searchParams.set('project', 'weekzer0');
  reportUrl.searchParams.set('source', platform);
  const report = link(reportUrl.href, 'Submit a ticket', icon('flag'));
  if (native) report.removeAttribute('target');
  return report;
}

function trafficNotice() {
  if (native || location.origin !== 'https://rupayon123.github.io' || !location.pathname.startsWith('/weekzer0/')) return null;
  return link('https://rupayon-mission-control.rupayon123.chatgpt.site/traffic-privacy.html', 'Traffic privacy');
}

function renderChrome() {
  document.documentElement.style.setProperty('--accent', campus.accent);
  const route = active();
  const brand = link('#home', h('span', { class: 'mark', 'aria-hidden': 'true' }, icon('spark')),
    h('span', { class: 'wordmark' }, campus.appName, h('small', {}, campus.school)));
  brand.className = 'brand';
  const nav = h('nav', { class: 'navigation', 'aria-label': 'Main navigation' },
    ...Object.entries(views).map(([id, [name, glyph]]) => {
      const item = link('#' + id, icon(glyph), h('span', {}, name));
      if (route === id) item.setAttribute('aria-current', 'page');
      return item;
    }));
  const setup = link('#setup', icon('settings'), h('span', {}, 'School setup'));
  setup.className = 'setup-link';
  if (route === 'setup') setup.setAttribute('aria-current', 'page');
  header.replaceChildren(h('div', { class: 'shell topbar' }, brand, nav, !native && setup));
  if (preview) header.append(h('div', { class: 'preview-bar' }, 'Previewing ' + campus.school, action('Exit preview', () => {
    preview = false;
    campus = official;
    state = readState();
    clearFilters();
    go('setup');
  }, 'text-button')));
  footer.replaceChildren(h('div', { class: 'shell bottom' },
    h('span', {}, campus.demo ? 'Fictional demo campus' : campus.school), h('span', {}, 'Built with WeekZer0'),
    !native && link('#setup', 'Create a school edition', icon('arrow-up')), reportLink(), trafficNotice()));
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

function row(event, showEndTime = false) {
  const title = action(event.title, e => openDetails(event, e.currentTarget), 'event-title');
  return h('li', { class: 'event-row' },
    h('div', { class: 'event-time' },
      h('time', { datetime: event.date + 'T' + event.start }, timeLabel(event.start)),
      showEndTime && h('span', {}, 'to ', h('time', { datetime: event.date + 'T' + event.end }, timeLabel(event.end)))),
    h('div', { class: 'event-body' }, h('span', { class: 'event-category' }, event.category), title,
      h('span', { class: 'event-location' }, icon('pin'), event.location)),
    saveButton(event));
}

function home() {
  const agenda = orderedEvents(campus.events);
  const firstDay = agenda.filter(event => event.date === agenda[0]?.date).slice(0, 3);
  const spotlight = agenda.find(event => event.id === campus.featuredEvent) ?? agenda[0];
  const schedule = link('#schedule', 'Explore the schedule', icon('arrow'));
  schedule.className = 'button primary';
  return [
    h('section', { class: 'hero' },
      h('div', { class: 'hero-copy' },
        h('p', { class: 'eyebrow' }, h('span', { class: 'accent-dot' }), campus.edition),
        h('h1', { tabindex: '-1' }, campus.welcome),
        h('p', { class: 'hero-intro' }, campus.intro),
        h('div', { class: 'hero-actions' }, schedule),
        h('p', { class: 'week-dates' }, icon('calendar'), dateRange(campus.startDate, campus.endDate))),
      h('div', { class: 'hero-visual' },
        h('img', { src: './assets/campus.webp', alt: '', width: '1200', height: '800', fetchpriority: 'high' }),
        h('div', { class: 'photo-caption' }, icon('spark'), campus.school))),
    h('div', { class: 'home-lower' },
      h('section', { class: 'agenda', 'aria-labelledby': 'agenda-title' },
        h('div', { class: 'section-head' }, h('h2', { id: 'agenda-title' }, 'Start here'), link('#schedule', 'Full schedule', icon('arrow'))),
        spotlight && h('div', { class: 'featured' }, h('div', { class: 'featured-icon' }, icon('flag')),
          h('div', {}, h('p', { class: 'event-category' }, 'Featured event'),
            action(spotlight.title, e => openDetails(spotlight, e.currentTarget), 'event-title'),
            h('p', { class: 'event-location' }, dateLabel(spotlight.date, { month: 'short', day: 'numeric' }) + ' · ' + timeLabel(spotlight.start) + ' · ' + spotlight.location)),
          saveButton(spotlight)),
        firstDay.length
          ? h('ul', { class: 'event-list' }, ...firstDay.filter(event => event.id !== spotlight?.id).map(event => row(event)))
          : h('p', { class: 'empty' }, 'The schedule will appear here when your school adds events.')),
      checklist()),
  ];
}

function clearFilters() {
  for (const key of Object.keys(filters)) filters[key] = '';
}

function eventDays(events, showEndTime = false) {
  const days = new Map();
  for (const event of events) {
    if (!days.has(event.date)) days.set(event.date, []);
    days.get(event.date).push(event);
  }
  return [...days].map(([date, items]) => h('section', { class: 'schedule-day' },
    h('h2', {}, dateLabel(date, { weekday: 'long', month: 'long', day: 'numeric' })),
    h('ul', { class: 'event-list' }, ...items.map(event => row(event, showEndTime)))));
}

function schedule() {
  const list = h('div', { class: 'schedule-results' });
  const count = h('p', { class: 'quiet', role: 'status' });
  const controls = h('div', { class: 'filters' });
  const search = h('input', { id: 'schedule-search', type: 'search', placeholder: 'Try “library” or “welcome”',
    autocomplete: 'off', enterkeyhint: 'search' });
  search.value = filters.query;
  search.addEventListener('input', () => {
    filters.query = search.value;
    update();
  });
  const searchBox = h('div', { class: 'schedule-search', role: 'search', 'aria-label': 'Orientation schedule' },
    h('label', { for: 'schedule-search' }, 'Search events'),
    h('div', { class: 'search-field' }, icon('search'), search));
  const dates = [...new Set(orderedEvents(campus.events).map(event => event.date))];
  const field = (key, label, choices) => {
    const select = h('select', { id: 'filter-' + key },
      h('option', { value: '' }, 'All ' + label.toLowerCase()),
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
  controls.append(field('date', 'Days', dates.map(value => [value, dateLabel(value, { weekday: 'short', month: 'short', day: 'numeric' })])),
    field('category', 'Categories', values('category')));
  if (values('campus').length > 1) controls.append(field('campus', 'Campuses', values('campus')));
  const groups = values('audience').filter(([value]) => value !== 'Everyone');
  if (groups.length) controls.append(field('audience', 'Groups', groups));

  function update() {
    const matches = filterEvents(campus.events, filters);
    count.textContent = matches.length + (matches.length === 1 ? ' event' : ' events') + ' · ' + campus.timeZone;
    const sections = eventDays(matches);
    list.replaceChildren(...(sections.length ? sections : [h('div', { class: 'empty' },
      h('h2', {}, 'No events match'),
      h('p', {}, 'Try another keyword or clear the filters.'),
      action('Clear filters', () => {
        clearFilters();
        search.value = '';
        controls.querySelectorAll('select').forEach(select => { select.value = ''; });
        update();
        search.focus();
      }, 'button outline'))]));
  }
  update();
  return [sectionHeading('Orientation schedule', dateRange(campus.startDate, campus.endDate)), searchBox, controls, count, list];
}

function saved() {
  const events = orderedEvents(campus.events).filter(event => state.saved.has(event.id));
  return [sectionHeading('Saved events', 'Keep your orientation plans handy on this device.'),
    events.length ? h('div', {}, ...eventDays(events, true))
      : h('div', { class: 'empty' }, icon('bookmark'), h('h2', {}, 'No saved events yet'),
        h('p', {}, 'Save an event from the schedule to find it here.'), link('#schedule', 'Browse the schedule', icon('arrow')))];
}

function guide() {
  const locations = new Map();
  for (const event of orderedEvents(campus.events)) {
    const key = (event.campus ?? '') + '\u0000' + event.location;
    const prior = locations.get(key);
    if (!prior || (!prior.directions && event.directions)) locations.set(key, event);
  }
  return [sectionHeading('Campus guide', 'Find where events take place and get ready for the week.'),
    h('div', { class: 'guide-layout' },
      h('section', { class: 'map-panel' }, h('h2', {}, 'Event locations'),
        locations.size ? h('ul', { class: 'location-list' }, ...[...locations.values()].map(event =>
          h('li', {}, icon('pin'), h('div', {}, h('strong', {}, event.location), h('small', {}, event.campus ?? campus.school)),
            event.directions && link(event.directions, 'Directions', icon('arrow-up'))))) : h('p', {}, 'Locations will appear when the schedule is published.')),
      checklist()),
    campus.resources.length > 0 && h('section', { class: 'map-panel resource-panel' },
      h('h2', {}, 'Student resources'), h('ul', { class: 'location-list' },
        ...campus.resources.map(resource => h('li', {}, link(resource.url, resource.label, icon('arrow-up')))))),
    !native && h('section', { class: 'map-panel resource-panel' }, h('h2', {}, 'Install the guide'),
      h('p', {}, 'On iPhone, open Safari, tap Share, then Add to Home Screen. On Android, open the Chrome menu and choose Install app or Add to Home screen.'))];
}

function openDetails(event, control) {
  opener = control;
  dialog.replaceChildren(h('div', { class: 'detail-top' },
    h('p', { class: 'event-category' }, event.category),
    action(icon('close'), () => dialog.close(), 'icon-button close-button')),
  h('h2', { id: 'detail-title', tabindex: '-1' }, event.title),
  h('dl', { class: 'detail-facts' },
    h('dt', {}, 'When'), h('dd', {}, dateLabel(event.date, { weekday: 'long', month: 'long', day: 'numeric' }) + ' · ' +
      timeLabel(event.start) + '–' + timeLabel(event.end) + ' (' + campus.timeZone + ')'),
    h('dt', {}, 'Where'), h('dd', {}, event.campus ? event.location + ' · ' + event.campus : event.location),
    h('dt', {}, 'Who'), h('dd', {}, event.audience ?? 'Everyone')),
  h('p', {}, event.description),
  event.accessibility && h('div', { class: 'access-note' }, h('strong', {}, 'Accessibility'), h('p', {}, event.accessibility)),
  h('div', { class: 'detail-actions' }, saveButton(event, false),
    event.directions && link(event.directions, 'Get directions', icon('arrow-up')),
    event.registration && link(event.registration, 'Register', icon('arrow-up'))));
  dialog.querySelector('.close-button').setAttribute('aria-label', 'Close event details');
  dialog.showModal();
  dialog.querySelector('h2').focus();
}

dialog.addEventListener('close', () => {
  if (active() === 'saved' && (opener === undefined || !state.saved.size ||
      ![...main.querySelectorAll('[data-save]')].every(button => state.saved.has(button.dataset.save)))) {
    render();
    main.querySelector('h1')?.focus();
  } else if (opener?.isConnected) opener.focus();
});

let editorView;
function go(route) {
  if (active() === route) render(true);
  else location.hash = route;
}

function render(focusHeading = false) {
  renderChrome();
  const route = active();
  let content;
  if (route === 'setup' && !native) {
    editorView ??= editor(official, updated => {
      preview = true;
      campus = updated;
      state = { saved: new Set(), done: new Set() };
      clearFilters();
      go('home');
    });
    content = [editorView];
  } else content = ({ home, schedule, saved, guide })[route]?.() ?? home();
  main.className = 'shell ' + (route === 'home' ? 'home-page' : 'inner-page');
  main.replaceChildren(...content.filter(Boolean));
  document.title = (route === 'home' ? campus.school : route === 'setup' ? 'School setup' : titleCase(views[route][0])) + ' · ' + campus.appName;
  if (focusHeading) {
    main.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

async function start() {
  try {
    const response = await fetch('./campus.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('School data could not be downloaded.');
    official = await response.json();
    const errors = validateCampus(official);
    if (errors.length) throw new Error(errors[0]);
    campus = official;
    state = readState();
    render();
    window.addEventListener('hashchange', () => { if (location.hash !== '#main') render(true); });
    if (!native && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline mode could not be enabled.', error));
    }
  } catch (error) {
    footer.replaceChildren(h('div', { class: 'shell bottom' }, reportLink(), trafficNotice()));
    main.replaceChildren(h('div', { class: 'empty', role: 'alert' },
      h('h1', {}, 'The guide could not load'), h('p', {}, error.message), action('Try again', start)));
  }
}

start();
