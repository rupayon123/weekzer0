import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCampus, publicEdition } from '../public/model.js';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const outputDir = fileURLToPath(new URL('../dist/', import.meta.url));
const input = process.argv.find(argument => argument.startsWith('--campus='))?.slice(9);
const data = await readFile(input ?? join(publicDir, 'campus.json'), 'utf8');
const campus = JSON.parse(data);
const errors = validateCampus(campus);
// Examples ship with demo builds only. A school shipping a live edition gets its own guide.
const examples = [];
if (campus.demo) {
  for (const file of ['prom', 'northern-prom', 'york-university', 'graduation', 'community', 'cedar-college', 'high-school', 'northfield-university']) {
    const sample = JSON.parse(await readFile(new URL('../examples/' + file + '.json', import.meta.url), 'utf8'));
    if (sample.id === campus.id) continue;
    errors.push(...validateCampus(sample).map(message => file + ': ' + message));
    if (!sample.demo) errors.push(file + ' must be marked as a sample.');
    examples.push(sample);
  }
}
if (errors.length) {
  console.error(errors.map(error => '• ' + error).join('\n'));
  process.exitCode = 1;
} else if (!process.argv.includes('--check')) {
  const encode = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  await cp(publicDir, outputDir, { recursive: true, filter: path => path !== join(publicDir,'campus.json') && (campus.demo || path !== join(publicDir,'northern.html')) });
  if (campus.demo) await cp(new URL('../docs/Studio.html',import.meta.url),join(outputDir,'studio.html'));
  await writeFile(join(outputDir, 'campus.json'), JSON.stringify(publicEdition(campus)));
  await writeFile(join(outputDir, 'editions.json'), JSON.stringify(examples.map(publicEdition)));
  const html = (await readFile(join(outputDir, 'index.html'), 'utf8'))
    .replace('content="RallyRibbon"', 'content="' + encode(campus.appName) + '"')
    .replace('<title>RallyRibbon · Event guide</title>', '<title>' + encode(campus.appName) + ' · Event guide</title>');
  await writeFile(join(outputDir, 'index.html'), html);

  const manifest = {
    id: './', start_url: './', scope: './', display: 'standalone',
    name: campus.appName + ' · ' + campus.school, short_name: campus.appName,
    description: campus.intro, background_color: campus.paper || '#faf7ff', theme_color: campus.paper || '#faf7ff',
    icons: [{ src:'./assets/ribbon.svg', type:'image/svg+xml', sizes:'any', purpose:'any' }, ...[192, 512].map(size => ({
      src: './assets/icon-' + size + '.png', type: 'image/png', sizes: size + 'x' + size,
      purpose: size === 512 ? 'any maskable' : 'any',
    }))],
  };
  await writeFile(join(outputDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
  const files = (await readdir(outputDir, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile()).map(entry => './' + join(entry.parentPath, entry.name).slice(outputDir.length))
    .sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(await readFile(join(outputDir, file)));
  const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
  await writeFile(join(outputDir, 'sw.js'),
    'const version = ' + JSON.stringify(hash.update(worker).digest('hex').slice(0, 16)) + ';\n' +
    'const files = ' + JSON.stringify(files) + ';\n' + worker);
  console.log('Built ' + campus.school + ' with ' + campus.events.length + ' events.');
} else {
  console.log('Guide configuration is valid.');
}
