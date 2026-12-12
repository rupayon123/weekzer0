import { occasionArt } from './occasion.js';
import { element as h } from './elements.js';

const kindColors = {
  group: '#075353',
  personal: '#771f49',
  school: '#2141f1',
  college: '#006964',
  university: '#4c328c',
};
const defaultInk = '#14151d';
const defaultPaper = '#f8f8f4';
const defaultAccent = '#ef865b';
const white = '#ffffff';
const hexColor = /^#[\da-f]{6}$/i;
const rasterUrl = /^data:image\/(?:png|jpeg|webp);base64,(?:[a-z0-9+/]{4})*(?:[a-z0-9+/]{2}==|[a-z0-9+/]{3}=)?$/i;

function color(value, fallback) {
  return typeof value === 'string' && hexColor.test(value) ? value : fallback;
}

function channels(hex) {
  return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

function mix(from, to, amount) {
  const target = channels(to);
  const result = channels(from).map((value, index) =>
    Math.round(value + (target[index] - value) * amount).toString(16).padStart(2, '0'));
  return '#' + result.join('');
}

function luminance(hex) {
  const [red, green, blue] = channels(hex).map(value => {
    const srgb = value / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a, b) {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

// Keep each color as close as possible to the supplied color while meeting its role.
function adjust(from, to, acceptable) {
  for (let step = 0; step < 20; step++) {
    const candidate = mix(from, to, step / 20);
    if (acceptable(candidate)) return candidate;
  }
  return to;
}

export function applyIdentity(campus) {
  const root = document.documentElement;
  const kind = Object.hasOwn(kindColors, campus.kind) ? campus.kind : 'school';
  const accent = color(campus.accent, defaultAccent);
  const brandSeed = campus.kind === kind ? color(campus.accent, kindColors[kind]) : kindColors[kind];

  // The existing printed cards and form fields are light surfaces.
  const ink = adjust(color(campus.ink, defaultInk), '#000000', value => contrast(value, white) >= 9);
  const paper = adjust(color(campus.paper, defaultPaper), white, value => luminance(value) >= 0.68);
  const pale = mix(brandSeed, white, 0.93);
  const highlight = mix(accent, white, 0.87);
  const surfaces = [white, paper, pale, highlight];
  const brand = adjust(brandSeed, '#000000', value =>
    contrast(value, white) >= 5.5 && surfaces.every(surface => contrast(value, surface) >= 4.5));
  const muted = adjust(mix(ink, paper, 0.32), ink, value =>
    surfaces.every(surface => contrast(value, surface) >= 4.5));
  const mark = adjust(accent, white, value => contrast(value, brand) >= 4.5 && contrast(value, ink) >= 4.5);
  const control = adjust(mix(brand, white, 0.48), brand, value =>
    surfaces.every(surface => contrast(value, surface) >= 3));

  root.dataset.campusKind = kind;
  root.dataset.editorial=String(campus.id==='northern-vogue-sample'||campus.themeIdea==='Vogue');
  root.dataset.occasion = campus.format || '';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',paper);
  const tokens = { ink, paper, pale, brand, muted, accent, mark, control, highlight };
  for (const [name, value] of Object.entries(tokens)) {
    root.style.setProperty('--identity-' + name, value);
  }
}

function artSource(value, limit) {
  return typeof value === 'string' && value.length <= limit && rasterUrl.test(value)
    && !value.endsWith(',') ? value : null;
}

export function logoMark(campus) {
  const spark = h('img',{src:'./assets/ribbon.svg',alt:'',width:44,height:44});
  const mark = h('span', { class: 'mark identity-mark', 'aria-hidden': 'true' }, spark);
  const source = artSource(campus.logo, 160000);
  if (source) {
    const image = h('img', {
      class: 'identity-logo',
      alt: '',
      decoding: 'async',
      onerror: () => {
        mark.classList.remove('has-logo');
        mark.replaceChildren(spark);
      },
      src: source,
    });
    mark.classList.add('has-logo');
    mark.replaceChildren(image);
  }
  return mark;
}

export function coverArt(campus) {
  const source = artSource(campus.cover, 640000);
  const cover = h('div', { class: 'poster-photo identity-cover', 'aria-hidden': 'true' });

  function defaultArt() {
    cover.classList.remove('has-cover');
    if (campus.format || campus.themeIdea==='Vogue' || ['group','personal'].includes(campus.kind)) {
      cover.classList.add('occasion-cover');
      cover.replaceChildren(h('img',{src:(campus.id==='northern-vogue-sample'||campus.themeIdea==='Vogue')?'./assets/northern.svg':occasionArt(campus.format||'community'),alt:'',width:'600',height:'520',fetchpriority:'high'}));
      return;
    }
    cover.replaceChildren(
      h('img', { src: './assets/campus.webp', alt: '', width: '1200', height: '800', fetchpriority: 'high' }),
      h('span', { class: 'sticker' }),
      h('span', { class: 'doodle' }),
    );
  }

  if (source) {
    cover.classList.add('has-cover');
    cover.append(h('img', { alt: '', fetchpriority: 'high', onerror: defaultArt, src: source }));
  } else {
    defaultArt();
  }
  return cover;
}
