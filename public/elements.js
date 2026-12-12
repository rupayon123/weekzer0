export function element(tag, properties = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(properties)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children.flat(Infinity).filter(value => value !== null && value !== undefined && value !== false));
  return node;
}

export function link(url, ...caption) {
  const props = { href: url };
  if (/^https:\/\//i.test(url)) {
    props.target = '_blank';
    props.rel = 'noopener noreferrer';
  }
  return element('a', props, ...caption);
}

const paths = {
  speaker: 'M3 9h5l11-5v15L8 14H3ZM8 9v5m-3 0 2 6h4l-2-5m13-5v3',
  route: 'M5 5h3a3 3 0 0 1 0 6H6a4 4 0 0 0 0 8h9m6-11c0 3-4 7-4 7s-4-4-4-7a4 4 0 0 1 8 0M17 8h.01M2 5h.1M18 19h3',
  headphones: 'M3 13v-2a9 9 0 0 1 18 0v2M3 13l4-1 2 8-4 1-2-8m18 0-4-1-2 8 4 1 2-8',
  books: 'M3 4q6-1 9 2 3-3 9-2v15q-6-1-9 2-3-3-9-2ZM12 6v15M6 8l3 1m-3 3 3 1m6-4 3-1',
  spark: 'M12 2v20M2 12h20M5 5l14 14m0-14L5 19',
  home: 'm3 10 9-7 9 7v10H3z M9 20v-6h6v6',
  calendar: 'M7 3v4m10-4v4M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  bookmark: 'M6 4h12v17l-6-4-6 4z',
  search: 'M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  bookmarked: 'M6 4h12v17l-6-4-6 4z',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6zm6-3v15m6-12v15',
  settings: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-5 2v4',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  'arrow-up': 'M6 18 18 6M8 6h10v10',
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM14 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z',
  clipboard: 'M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3m-6-2h6v4H9zm-1 11 3 3 5-6',
  flag: 'M5 22V3m0 2c4-5 10 4 15 0v10c-5 4-11-5-15 0',
  close: 'm6 6 12 12M6 18 18 6',
};

export function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const path = document.createElementNS(namespace, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', name === 'bookmarked' ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
