import { element as h, icon, link } from './elements.js';
import { validateCampus } from './model.js';

const schoolFields = [
  ['id', 'Edition ID', 'text', true], ['appName', 'App name', 'text', true],
  ['school', 'School name', 'text', true], ['edition', 'Edition label', 'text', true],
  ['welcome', 'Welcome headline', 'text', true], ['intro', 'Introduction', 'textarea', true],
  ['startDate', 'First date', 'date', true], ['endDate', 'Last date', 'date', true],
  ['timeZone', 'Campus time zone', 'text', true], ['accent', 'Accent colour', 'color', true],
  ['featuredEvent', 'Featured event ID', 'text', false],
];

const lists = {
  events: {
    title: 'Events', item: 'event', limit: 500,
    fields: [
      ['id', 'Event ID', 'text', true], ['title', 'Event name', 'text', true],
      ['date', 'Date', 'date', true], ['category', 'Category', 'text', true],
      ['start', 'Start time', 'time', true], ['end', 'End time', 'time', true],
      ['campus', 'Campus', 'text', false], ['audience', 'Student group', 'text', false],
      ['location', 'Venue or meeting point', 'text', true], ['description', 'Description', 'textarea', true],
      ['accessibility', 'Accessibility information', 'textarea', false],
      ['directions', 'Directions link (HTTPS)', 'url', false], ['registration', 'Registration link (HTTPS)', 'url', false],
    ],
  },
  checklist: {
    title: 'Checklist', item: 'task', limit: 30,
    fields: [['id', 'Task ID', 'text', true], ['label', 'Task', 'text', true]],
  },
  resources: {
    title: 'Campus resources', item: 'resource', limit: 30,
    fields: [['label', 'Link label', 'text', true], ['url', 'Link (HTTPS)', 'url', true]],
  },
};

export function editor(initial, showPreview) {
  const root = h('section', { class: 'editor' });
  const body = h('div', { class: 'editor-body' });
  const notice = h('div', { class: 'editor-notice', role: 'status', tabindex: '-1' });
  const form = h('form', { novalidate: '' });
  const file = h('input', { type: 'file', accept: '.json,application/json' });
  let readForm;

  const button = (caption, handler, className = 'button outline') =>
    h('button', { type: 'button', class: className, onclick: handler }, caption);

  function message(text, errors = []) {
    notice.replaceChildren(h('p', {}, text), errors.length > 0 && h('ul', {}, ...errors.map(error => h('li', {}, error))));
    notice.classList.toggle('error', errors.length > 0);
    notice.focus();
  }

  function fields(definitions, data) {
    const controls = {};
    const grid = h('div', { class: 'editor-grid' }, ...definitions.map(([key, label, kind, required]) => {
      const attributes = required ? { required: '', 'aria-required': 'true' } : {};
      const control = kind === 'textarea' ? h('textarea', { ...attributes, rows: '3' })
        : h('input', { ...attributes, type: kind });
      control.value = data[key] ?? '';
      controls[key] = control;
      return h('label', { class: kind === 'textarea' ? 'wide' : '' }, label + (required ? '' : ' (optional)'), control);
    }));
    return { grid, read: () => Object.fromEntries(Object.entries(controls)
      .map(([key, control]) => [key, control.value.trim()]).filter(([, value]) => value !== '')) };
  }

  function populate(data) {
    const school = fields(schoolFields, data);
    const demo = h('input', { type: 'checkbox' });
    demo.checked = data.demo;
    const sections = {};
    for (const [key, list] of Object.entries(lists)) {
      const entries = h('div', { class: 'entries' });
      const readers = new Map();
      const add = button('Add ' + list.item, () => addEntry({}, true));
      const section = h('section', { class: 'editor-panel' }, h('h2', {}, list.title), entries, add);
      function addEntry(item, focus = false) {
        const controls = fields(list.fields, item);
        const name = h('legend', {}, item.title || item.label || 'New ' + list.item);
        const entry = h('fieldset', {}, name, controls.grid, button('Remove ' + list.item, () => {
          readers.delete(entry);
          entry.remove();
          add.disabled = false;
          add.focus();
        }, 'text-button'));
        entries.append(entry);
        readers.set(entry, controls.read);
        add.disabled = readers.size >= list.limit;
        if (focus) entry.querySelector('input')?.focus();
      }
      data[key].forEach(item => addEntry(item));
      sections[key] = { section, read: () => [...readers.values()].map(read => read()) };
    }
    body.replaceChildren(h('section', { class: 'editor-panel' },
      h('h2', {}, 'School and dates'),
      h('p', { class: 'quiet' }, 'Use a unique edition ID such as my-college-fall-2027. Use lowercase letters, numbers and hyphens for all IDs.'),
      school.grid, h('label', { class: 'checkbox' }, demo, 'Mark this edition as a fictional demo')),
    ...Object.values(sections).map(({ section }) => section));
    readForm = () => ({ version: 1, ...school.read(), demo: demo.checked,
      ...Object.fromEntries(Object.entries(sections).map(([key, { read }]) => [key, read()])) });
  }

  function process(callback) {
    const data = readForm();
    const errors = validateCampus(data);
    if (errors.length) message('Review the school edition before continuing.', errors);
    else callback(data);
  }

  function download(data) {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = h('a', { href: url, download: 'campus.json' });
    root.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    message('Downloaded campus.json. Replace public/campus.json in your school repository to publish it.');
  }

  file.addEventListener('change', async () => {
    const [selected] = file.files;
    if (!selected) return;
    try {
      if (selected.size > 1_500_000) throw new Error('Choose a campus.json file under 1.5 MB.');
      const data = JSON.parse(await selected.text());
      const errors = validateCampus(data);
      if (errors.length) message('The file could not be imported.', errors);
      else {
        populate(data);
        message('School edition imported.');
      }
    } catch (error) {
      message('The file could not be imported.', [error.message]);
    } finally {
      file.value = '';
    }
  });
  form.addEventListener('submit', event => event.preventDefault());
  populate(initial);
  root.append(
    h('div', { class: 'page-heading' }, h('h1', { tabindex: '-1' }, 'Create a school edition'),
      h('p', {}, 'Add your own school, schedule and resources, then preview and download your edition.')),
    h('div', { class: 'publish-help' }, h('h2', {}, 'Publish in three steps'),
      h('ol', {}, h('li', {}, 'Fill in this form and download campus.json.'),
        h('li', {}, 'Create a copy of the template on GitHub and replace public/campus.json.'),
        h('li', {}, 'Under Settings → Pages, select GitHub Actions. Run “Publish guide” from the Actions tab and open the link it gives you.')),
      link('https://github.com/rupayon123/weekzer0', 'Get the template and full instructions', icon('arrow-up'))),
    h('label', { class: 'import-control' }, 'Import an existing campus.json', file),
    notice, form);
  form.append(body, h('div', { class: 'editor-actions' },
    button('Preview edition', () => process(showPreview)),
    button('Download campus.json', () => process(download), 'button primary')));
  return root;
}
