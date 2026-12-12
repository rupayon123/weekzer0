import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// The CI job serves the bundled fictional editions from dist, with no issuer.
const site = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ reducedMotion: 'reduce', locale: 'en-CA' });
  context.setDefaultTimeout(12_000);
  let errors = 0;
  context.on('weberror', () => errors++);
  let page = await context.newPage();
  const button = name => page.getByRole('button', { name, exact: true });
  const nav = hash => page.locator(`.navigation a[href="#${hash}"]`).click();
  const save = id => page.locator(`.schedule-results [data-save="${id}"]`);
  async function checkWidth(width) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, `Horizontal overflow at ${width}px`);
  }
  async function switchSchool(name) {
    await page.locator('.setup-link').click();
    const school = page.locator('.school-row').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await school.getByRole('button', { name: 'Open guide' }).click();
    await page.locator('.hero').waitFor();
    assert.equal(await page.locator('.wordmark small').textContent(), name);
  }
  async function checkPlan(titles) {
    await page.locator('.personal-timeline').waitFor();
    assert.deepEqual(await page.locator('.personal-timeline .event-title').allTextContents(), titles);
  }

  await page.goto(site);
  await page.locator('.hero').waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 30_000 });
  await checkWidth(375);
  await nav('schedule');
  const search = page.getByRole('searchbox', { name: 'Search events' });
  await search.fill('Atlas Hall lobby');
  assert.equal(await page.locator('.schedule-results .event-row').count(), 1);
  await button('Walk your first day').click();
  const dialog = page.getByRole('dialog');
  assert.equal(await dialog.locator('.move-facts s').textContent(), 'South lawn');
  assert.equal(await dialog.locator('.move-facts b').textContent(), 'Atlas Hall lobby');
  await dialog.getByRole('button', { name: 'Save Walk your first day' }).click();
  await page.keyboard.press('Escape');
  await page.locator('.schedule-results .event-title:focus').waitFor();
  assert.equal(await save('tour').getAttribute('aria-pressed'), 'true');
  await button('Got it').click();
  await button('Reset').click();
  await button('Filters').click();
  const available = page.getByLabel('Hide unsaved events that overlap my plans');
  await available.check();
  assert.equal(await save('commute').count(), 0);
  assert.equal(await save('tour').count(), 1);
  await available.uncheck();
  await save('commute').click();
  await save('lunch').click();
  for (const width of [320, 768, 1280]) await checkWidth(width);
  const york = ['Walk your first day', 'First week for commuters', 'Lunch with the design teams'];
  await nav('saved');
  await checkPlan(york);
  assert.equal(await page.locator('.personal-timeline .overlap').count(), 2);

  // Both schools use the same lunch ID. A shared set would leak a bookmark.
  await switchSchool('Maple Heights High School');
  await nav('schedule');
  await save('lunch').waitFor();
  assert.equal(await save('lunch').getAttribute('aria-pressed'), 'false');
  await save('homeroom').click();
  await nav('saved');
  await checkPlan(['Meet your homeroom']);
  await switchSchool('York University');

  // Discard the live DOM. A new document must boot from the installed worker.
  await page.close();
  await context.setOffline(true);
  page = await context.newPage();
  const response = await page.goto(site + '#saved');
  assert.ok(response?.fromServiceWorker(), 'The offline document must come from the worker');
  await page.locator('#connection-note').waitFor();
  await checkPlan(york);
  assert.equal(await page.locator('.school-updates').count(), 0);
  assert.equal(await page.locator('.personal-timeline .event-location').first().textContent(), 'Atlas Hall lobby');
  await checkWidth(375);
  console.log('Schedule, venue acknowledgement, school isolation and offline restart passed.');

  await page.locator('#site-footer a[href="#desk"]').click();
  await page.getByLabel('Event name', { exact: true }).fill('CI paper plane club');
  await page.getByLabel('Meeting point', { exact: true }).fill('Sample hall');
  await page.getByLabel('Number of places').fill('1');
  await button('Create device event').click();
  await button('Issue one ticket').click();
  // Keep the simulated bearer value inside the page, out of logs and artifacts.
  const ticket = await page.locator('.admit-one code').evaluateHandle(el => ({ printed: el.textContent }));
  await button('Back to desk').click();
  const input = page.getByLabel('Ticket code', { exact: true });
  await input.waitFor();
  assert.equal(await button('Issue one ticket').count(), 0);
  await checkWidth(375);
  let firstAdmission;
  for (const state of ['success', 'duplicate']) {
    await input.evaluate((field, value) => { field.value = value.printed; }, ticket);
    await input.press('Enter');
    const timestamp = await page.locator(`.scan-result[data-state="${state}"] time`).getAttribute('datetime');
    assert.ok(timestamp);
    firstAdmission ??= timestamp;
    assert.equal(timestamp, firstAdmission);
    assert.equal(await page.locator('.door-count strong').textContent(), '1 admitted');
  }
  await ticket.dispose();
  await page.reload();
  await button('Open check-in').click();
  await input.waitFor();
  assert.equal(await page.locator('.door-count strong').textContent(), '1 admitted');
  assert.equal(errors, 0, 'Uncaught page errors');
  console.log('Offline device desk, capacity, manual admission and duplicate rejection passed.');
} finally {
  await browser.close();
}
