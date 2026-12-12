import { element as h, icon, link } from './elements.js';
import { occasions, colours } from './occasion.js';
import { validateCampus, matchesAdmission } from './model.js';

const kinds = [['group','Club or community'],['personal','Private host'], ['school', 'High school'], ['college', 'College'], ['university', 'University']];
const palettes = [
  ...colours.map(s=>[s.title,s.accent,s.ink,s.paper]),
  ['Campus blue', '#2459c4', '#172348', '#f5f7ff'],
  ['Forest green', '#317454', '#18372c', '#f5f8ef'],
  ['Maroon and gold', '#d89b2c', '#451a2c', '#fff8ea'],
];
const defaultAccent = palettes[0][1];
const imageTypes = 'image/png,image/jpeg,image/webp';
const images = [
  ['logo', 'Event logo', 320, 320, 160_000, 'image/webp'],
  ['cover', 'Cover photo', 1280, 800, 640_000, 'image/jpeg'],
];
const inlineImage = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const schoolFields = [
  ['school', 'Host, group or school', 'text', true, 80], ['kind', 'Host type', 'select'],
  ['startDate', 'First date', 'date', true], ['endDate', 'Last date', 'date', true],
  ['edition', 'Guide label', 'text', true, 70], ['timeZone', 'Local time zone', 'text', true, 160],
  ['format','Occasion','select'], ['venue','Admission venue','text',false,100],
  ['entryLink','Whole-event registration link (HTTPS)','url',false,1200],
  ['welcome', 'Event name or welcome headline', 'text', true, 90], ['intro', 'Introduction', 'textarea', true, 250],
  ['appName', 'App name', 'text', true, 36], ['id', 'Edition ID', 'text', true, 64],
  ['featuredEvent', 'Featured event ID', 'text', false, 64],
];
const brandFields = [
  ['themeIdea', 'Theme idea', 'textarea', false, 240],
  ['accent', 'Accent colour', 'color', true],
  ['ink', 'Text colour (hex)', 'text', false, 7],
  ['paper', 'Background colour (hex)', 'text', false, 7],
];

const lists = {
  events: {
    title: 'Events', item: 'event', limit: 500,
    fields: [
      ['title', 'Event name', 'text', true, 100], ['id', 'Event ID', 'text', true, 64],
      ['date', 'Date', 'date', true], ['category', 'Category', 'text', true, 45],
      ['start', 'Start time', 'time', true], ['end', 'End time', 'time', true],
      ['campus', 'Site or campus', 'text', false, 70], ['audience', 'Audience', 'text', false, 70],
      ['location', 'Venue or meeting point', 'text', true, 100],
      ['directions', 'Directions link (HTTPS)', 'url'],
      ['description', 'Description', 'textarea', true, 1200],
      ['accessibility', 'Accessibility information', 'textarea', false, 350],
      ['registration', 'Registration link (HTTPS)', 'url'],
    ],
  },
  checklist: {
    title: 'Checklist', item: 'task', limit: 30,
    fields: [['label', 'Task', 'text', true, 120], ['id', 'Task ID', 'text', true, 64]],
  },
  resources: {
    title: 'Useful links', item: 'resource', limit: 30,
    fields: [['label', 'Link label', 'text', true, 120], ['url', 'Link (HTTPS)', 'url', true]],
  },
};
const venueFields = [
  ['previousLocation', 'Previous venue', 'text', false, 100],
  ['changeNote', 'Venue change note for guests', 'textarea', false, 240],
];

function blankEdition() {
  return {
    version: 1, demo: false, accent: defaultAccent, edition: 'Event guide', appName: 'RallyRibbon',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    events: [], checklist: [], resources: [],
  };
}

function slug(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '');
}

async function resizeImage(file, maxWidth, maxHeight, limit, outputType) {
  if (file.size > 12_000_000) throw new Error('Choose an image under 12 MB.');
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (offset, bytes) => bytes.every((byte, index) => header[offset + index] === byte);
  const raster = matches(0, [137, 80, 78, 71, 13, 10, 26, 10])
    || matches(0, [255, 216, 255])
    || (matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]));
  if (!raster) throw new Error('Choose a PNG, JPEG or WebP image.');
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 32_000_000) {
      throw new Error('Choose an image smaller than 32 megapixels.');
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image editing is unavailable in this browser.');
    let scale = Math.min(1, maxWidth / width, maxHeight / height);
    for (let attempt = 0; attempt < 8; attempt++, scale *= 0.75) {
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      if (outputType === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL(outputType, 0.82);
      if (encoded.length <= limit && inlineImage.test(encoded)) return encoded;
    }

    throw new Error('Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 1;
    canvas.height = 1;
  }
}

export function editor(initial, showPreview, { examples = [], native = false } = {}) {
  const root = h('section', { class: 'editor' });
  const body = h('div', { class: 'editor-body' });
  const notice = h('div', { class: 'editor-notice', role: 'status', tabindex: '-1' });
  const draftStatus = h('p', { class: 'editor-draft-status', role: 'status' });
  const form = h('form', { novalidate: '' });
  const file = h('input', { type: 'file', accept: '.json,application/json' });
  const draftKey = 'weekzer0:editor-draft:' + new URL('.', location.href).pathname + ':' + (initial?.id ?? 'new');
  let readForm;
  let saveTimer;
  let dirty = false;
  let storageFailed = false;
  let pendingImages = 0;
  let draft;

  const button = (caption, handler, className = 'button outline') =>
    h('button', { type: 'button', class: className, onclick: handler }, caption);

  function message(text, errors = []) {
    notice.replaceChildren(h('p', {}, text), errors.length > 0 && h('ul', {}, ...errors.map(error => h('li', {}, error))));
    notice.classList.toggle('error', errors.length > 0);
    notice.focus();
  }

  function saveDraft() {
    clearTimeout(saveTimer);
    if (!dirty) return true;
    let status = 'Draft saved in this browser.';
    try {
      localStorage.setItem(draftKey, JSON.stringify(readForm()));
      storageFailed = false;
    } catch {
      status = 'This browser could not save the draft. Keep this tab open or download campus.json.';
      storageFailed = true;
    }
    if (draftStatus.textContent !== status) draftStatus.textContent = status;
    return !storageFailed;
  }

  function markChanged() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 250);
  }

  function replaceEdition(data, feedback) {
    if (pendingImages) {
      message('Wait for the images to finish processing.');
      return false;
    }
    if (dirty && !window.confirm('Replace the current draft? Download campus.json first if you want to keep it.')) return false;
    populate(data);
    dirty = true;
    saveDraft();
    message(feedback);
    return true;
  }

  function fields(definitions, data) {
    const controls = {};
    const grid = h('div', { class: 'editor-grid' }, ...definitions.map(([key, label, kind, required, limit]) => {
      const attributes = required ? { required: '' } : {};
      if (limit) attributes.maxlength = String(limit);
      const control = kind === 'textarea' ? h('textarea', { ...attributes, rows: '3' })
        : kind === 'select' ? h('select', attributes, h('option', { value: '' }, key==='format'?'Multi-day or separate events':'Choose a type'),
          ...(key==='format'?occasions.map(t=>[t.format,t.label]):kinds).map(([value, caption]) => h('option', { value }, caption)))
        : h('input', { ...attributes, type: kind });
      if (key === 'ink' || key === 'paper') control.placeholder = '#123456';
      if (key === 'themeIdea') control.placeholder = 'For example, a midnight garden with pink ribbons';
      control.value = data[key] ?? '';
      controls[key] = control;
      return h('label', { class: kind === 'textarea' ? 'wide' : '' }, label + (required ? '' : ' (optional)'), control);
    }));
    return {
      grid, controls,
      read: () => Object.fromEntries(Object.entries(controls)
        .map(([key, control]) => [key, control.value.trim()]).filter(([, value]) => value !== '')),
    };
  }

  function suggestIdentity(source, targets, suggest) {
    let previous = source.value.trim();
    source.addEventListener('input', () => {
      const value = source.value.trim();
      for (const [key, control] of Object.entries(targets)) {
        if (!control.value || control.value === suggest(key, previous)) control.value = suggest(key, value);
      }
      previous = value;
    });
  }

  function artwork(data) {
    const values = {};
    const controls = images.map(([key, label, maxWidth, maxHeight, limit, outputType]) => {
      if (typeof data[key] === 'string' && data[key].length <= limit && inlineImage.test(data[key])) values[key] = data[key];
      const preview = h('img', { class: 'editor-art-preview', alt: label + ' preview' });
      const input = h('input', { type: 'file', accept: imageTypes });
      const status = h('p', { class: 'quiet editor-art-status', role: 'status' });
      const remove = button('Remove ' + label.toLowerCase(), () => {
        delete values[key];
        redraw();
        input.focus();
        markChanged();
        status.textContent = label + ' removed.';
      }, 'text-button');

      function redraw() {
        preview.hidden = !values[key];
        remove.hidden = !values[key];
        if (values[key]) preview.src = values[key];
        else preview.removeAttribute('src');
      }

      input.addEventListener('change', async () => {
        const [selected] = input.files;
        if (!selected) return;
        pendingImages++;
        input.disabled = true;
        remove.disabled = true;
        status.textContent = 'Preparing ' + label.toLowerCase() + '…';
        try {
          values[key] = await resizeImage(selected, maxWidth, maxHeight, limit, outputType);
          redraw();
          markChanged();
          status.textContent = label + ' ready.';
        } catch (error) {
          status.textContent = error.message || 'This image could not be opened.';
        } finally {
          pendingImages--;
          input.value = '';
          input.disabled = false;
          remove.disabled = false;
        }
      });

      redraw();
      return h('div', { class: 'editor-art-item', 'data-art': key },
        h('label', {}, label + ' (optional)', input), preview, status, remove);
    });
    return { grid: h('div', { class: 'editor-art-grid' }, controls), read: () => values };
  }

  function eventVenue(item, controls) {
    const updates = fields(venueFields, item);
    const note = h('p', { class: 'quiet editor-venue-notice', role: 'status' });
    const detail = h('details', { class: 'editor-venue-update' },
      h('summary', {}, 'Last-minute venue change'),
      h('p', { class: 'quiet' }, 'Enter the new venue above. Add the former venue and a note so guests know where to go.'),
      updates.grid);
    detail.open = Boolean(item.previousLocation || item.changeNote);
    const venue = controls.location;
    const directions = controls.directions;
    const previousLocation = updates.controls.previousLocation;
    let knownVenue = item.location || '';
    let knownDirections = item.directions || '';

    function updateVenue() {
      const currentVenue = venue.value.trim();
      if (!currentVenue || currentVenue === knownVenue) return;
      if (knownVenue) {
        if (!previousLocation.value.trim()) previousLocation.value = knownVenue;
        if (knownDirections && directions.value.trim() === knownDirections) {
          directions.value = '';
          note.textContent = 'The earlier directions link was cleared. Add directions to the new venue if available.';
        }
        detail.open = true;
      }
      knownVenue = currentVenue;
      knownDirections = directions.value.trim();
    }

    venue.addEventListener('change', updateVenue);
    directions.addEventListener('change', () => {
      if (venue.value.trim() === knownVenue) knownDirections = directions.value.trim();
    });
    function read(event) {
      const update = updates.read();
      if (event.location && knownVenue && event.location !== knownVenue) {
        update.previousLocation ??= knownVenue;
        if (event.directions === knownDirections) delete event.directions;
      }
      if (update.previousLocation === event.location) delete update.previousLocation;
      return { ...event, ...update };
    }

    return { detail, note, read };
  }

  function populate(data) {
    const school = fields(schoolFields, data);
    const branding = fields(brandFields, { accent: defaultAccent, ...data });
    const art = artwork(data);
    const demo = h('input', { type: 'checkbox' });
    demo.checked = Boolean(data.demo);
    const { school: name, id, appName, welcome } = school.controls;
    suggestIdentity(name, { id, appName, welcome }, (key, value) => {
      if (key === 'id') return slug(value);
      if (key === 'appName') return value.slice(0, 36).trim();
      return value ? ('Welcome to ' + value).slice(0, 90).trim() : '';
    });

    const preset = h('select', {}, h('option', { value: '' }, 'Choose a starting palette'),
      ...palettes.map(([label], index) => h('option', { value: String(index) }, label)));
    preset.addEventListener('change', () => {
      if (!preset.value) return;
      const [, accent, ink, paper] = palettes[Number(preset.value)];
      branding.controls.accent.value = accent;
      branding.controls.ink.value = ink;
      branding.controls.paper.value = paper;
      markChanged();
    });
    branding.grid.addEventListener('input', () => { preset.value = ''; });

    const sections = {};
    for (const [key, list] of Object.entries(lists)) {
      const entries = h('div', { class: 'entries' });
      const readers = new Map();
      const add = button('Add ' + list.item, () => {
        addEntry({}, true);
        markChanged();
      });
      const section = h('section', { class: 'editor-panel' }, h('h2', {}, list.title), entries, add);
      function addEntry(item, focus = false) {
        const controls = fields(list.fields, item);
        const title = controls.controls.title ?? controls.controls.label;
        const legend = h('legend', {}, item.title || item.label || 'New ' + list.item);
        title.addEventListener('input', () => { legend.textContent = title.value.trim() || 'New ' + list.item; });
        if (controls.controls.id) suggestIdentity(title, { id: controls.controls.id }, (_, value) => slug(value));
        const venue = key === 'events' ? eventVenue(item, controls.controls) : null;
        const read = () => {
          const item = controls.read();
          return venue ? venue.read(item) : item;
        };
        const entry = h('fieldset', {}, legend, controls.grid, venue?.note, venue?.detail,
          button('Remove ' + list.item, () => {
            if (Object.keys(read()).length && !window.confirm('Remove this ' + list.item + ' from the draft?')) return;
            readers.delete(entry);
            entry.remove();
            add.disabled = false;
            add.focus();
            markChanged();
          }, 'text-button'));
        entries.append(entry);
        readers.set(entry, read);
        add.disabled = readers.size >= list.limit;
        if (focus) title.focus();
      }
      data[key].forEach(item => addEntry(item));
      sections[key] = { section, read: () => [...readers.values()].map(read => read()) };
    }

    body.replaceChildren(
      h('section', { class: 'editor-panel' }, h('h2', {}, 'Host and dates'),
        h('p', { class: 'quiet' }, 'Choose an occasion and admission venue for one pass covering every activity on a single day. Leave the occasion blank for a multi-day guide or individual event tickets. Keep the same guide ID when making updates.'),
        school.grid, h('label', { class: 'checkbox' }, demo, 'Mark this guide as a fictional sample')),
      h('section', { class: 'editor-panel editor-brand' }, h('h2', {}, 'Make it yours'),
        h('p', { class: 'quiet' }, 'Jot down a theme idea, choose a palette and adjust its colours. Use six-digit hex colours for text and background.'),
        h('label', { class: 'editor-preset' }, 'Palette preset', preset), branding.grid,
        h('p', { class: 'quiet' }, 'Use PNG, JPEG or WebP images. Images are resized in your browser and included in the edition file.'),
        art.grid),
      ...Object.values(sections).map(({ section }) => section));
    readForm = () => ({ version: 1, ...school.read(), ...branding.read(), ...art.read(), demo: demo.checked,
      ...Object.fromEntries(Object.entries(sections).map(([key, { read }]) => [key, read()])) });
  }

  root.addListing=(entry,registration)=>{
    if(pendingImages) throw Error('Finish uploading artwork first.');
    const data=readForm();
    if(data.timeZone!==entry.timeZone || data.school!==entry.school)
      throw Error('Choose the matching host and time zone in Guide setup first.');
    if (matchesAdmission(data,entry)) {
      if (!registration) throw Error('Your guide already includes the whole event. Issue individual tickets at this desk.');
      if (data.entryLink && data.entryLink!==registration && !confirm('Replace the whole-event registration link?')) return false;
      data.entryLink=registration;
      populate(data);dirty=true;saveDraft();
      message('Registration added to the guide. Anyone with the link can request a ticket.');
      return true;
    }
    if(data.format) throw Error('This ticket does not match the host, name, venue, date and hours of this occasion. Check the guide before linking.');
    const previous=data.events.find(item=>['title','date','start','end','location'].every(k=>entry[k]===item[k]));
    if(previous && !registration) throw Error('This event is already in the draft.');
    if(previous?.registration && previous.registration!==registration &&
        !confirm('Replace the registration link for this event?')) return false;
    if(!previous && data.events.length>=500)throw Error('The guide has reached 500 events.');
    const item=previous??{id:'event-'+entry.id,title:entry.title,date:entry.date,start:entry.start,end:entry.end,
      category:'Event',location:entry.location,description:'Bring your ticket to the check-in desk.'};
    if(registration)item.registration=registration;
    if(!previous)data.events.push(item);
    if(!data.startDate || data.startDate>entry.date)data.startDate=entry.date;
    if(!data.endDate || data.endDate<entry.date)data.endDate=entry.date;
    populate(data);dirty=true;saveDraft();
    message('Event added to your local draft. Review the dates and description before sharing.');
    return true;
  };

  function process(callback) {
    if (pendingImages) {
      message('Wait for the images to finish processing.');
      return;
    }
    const data = readForm();
    const errors = validateCampus(data);
    if (errors.length) message('Review the guide before continuing.', errors);
    else {
      const normalized=value=>value?.trim().toLowerCase().replace(/\s+/g,' ')||'';
      const first=data.events.find((entry,i)=>data.events.some((other,j)=>j>i && entry.date===other.date &&
        normalized(entry.location)===normalized(other.location) && normalized(entry.campus)===normalized(other.campus) &&
        entry.start<other.end && other.start<entry.end));
      if(first && !confirm(first.location+' has overlapping events on '+first.date+'. Continue with the shared room?'))return;
      saveDraft();
      callback(data);
    }
  }

  function download(data) {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = h('a', { href: url, download: 'campus.json' });
    root.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    message('Check your downloads for campus.json. Review the file before sharing.');
  }

  file.addEventListener('change', async () => {
    const [selected] = file.files;
    if (!selected) return;
    file.disabled = true;
    try {
      if (selected.size > 5_000_000) throw new Error('Choose a campus.json file under 5 MB.');
      const data = JSON.parse(await selected.text());
      const errors = validateCampus(data);
      if (errors.length) message('The file could not be imported.', errors);
      else replaceEdition(data, 'Guide imported.');
    } catch (error) {
      message('The file could not be imported.', [error.message]);
    } finally {
      file.value = '';
      file.disabled = false;
    }
  });

  form.addEventListener('submit', event => event.preventDefault());
  body.addEventListener('input', event => {
    if (event.target.type !== 'file') markChanged();
  });
  body.addEventListener('change', event => {
    if (event.target.type !== 'file') markChanged();
  });
  window.addEventListener('pagehide', saveDraft);
  const protectDraft = event => {
    if (pendingImages || !saveDraft()) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  window.addEventListener('beforeunload',protectDraft);
  root.release=()=>{
    saveDraft();
    window.removeEventListener('pagehide',saveDraft);
    window.removeEventListener('beforeunload',protectDraft);
  };
  try {
    const stored = JSON.parse(localStorage.getItem(draftKey));
    if (stored?.version === 1 && Object.keys(lists).every(key =>
      Array.isArray(stored[key]) && stored[key].length <= lists[key].limit
      && stored[key].every(item => item && typeof item === 'object' && !Array.isArray(item)))) draft = stored;
  } catch { /* The editor still works without browser storage. */ }
  populate(draft ?? initial ?? blankEdition());
  dirty = Boolean(draft);
  if (dirty) draftStatus.textContent = 'Draft restored from this browser.';

  root.startOccasion = data => replaceEdition(data,'Your event is ready to edit. Review the schedule and choose Preview edition to save this guide.');
  const starters = [link('#create','Plan a single event',icon('arrow')),button('Start a blank guide', () => replaceEdition(blankEdition(), 'Blank guide ready. Enter the host name to begin.'), 'button primary')];
  if (examples.length) {
    const sample = h('select', {}, h('option', { value: '' }, 'Choose an example'),
      ...examples.map((edition, index) => h('option', { value: String(index) }, edition.format?edition.welcome+' · '+edition.edition:edition.school)));
    const loadSample = button('Load example', () => {
      replaceEdition(examples[Number(sample.value)], 'Example loaded into the editor.');
    });
    loadSample.disabled = true;
    sample.addEventListener('change', () => { loadSample.disabled = sample.value === ''; });
    starters.push(h('label', {}, 'Example edition', sample), loadSample);
  }
  root.append(
    h('div', { class: 'page-heading' }, h('h1', { tabindex: '-1' }, 'Guide setup'),
      h('p', {}, 'Set up a single gathering or a schedule for a club, school, college or university.')),
    h('section', { class: 'editor-panel editor-start' }, h('h2', {}, 'Choose a starting point'),
      h('div', { class: 'editor-start-options' }, starters,
        h('label', { class: 'import-control' }, 'Import an existing campus.json', file)),
      draftStatus),
    notice, form,
    h('div', { class: 'publish-help' }, h('h2', {}, 'Use your guide'),
      h('p', {}, 'Preview the edition and choose Save to this device. Check the sample label before sharing it.'),
      !native && h('p', {}, 'Download campus.json to share approved public details. Others can import it under Guides. Leave personal details, passwords and private links out.')));
  form.append(body, h('div', { class: 'editor-actions' },
    button('Preview edition', () => process(showPreview), 'button primary'),
    !native && button('Download campus.json', () => process(download))));
  return root;
}
