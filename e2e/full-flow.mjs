/**
 * End-to-end check in a real browser against the running system (database, backend, AI service, frontend).
 * It creates real records, so use it only on a development database that was filled with "npm run db:seed".
 *
 *   E2E_PASSWORD   the SEED_PASSWORD from backend/.env (required)
 *   E2E_URL        default http://localhost:5173
 *   E2E_PHOTO      optional photo of a pothole; without it a drawn test picture is used
 *   E2E_PHOTO_AFTER  optional photo for "after the repair"
 *   E2E_SHOTS      optional folder for screenshots
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.E2E_URL || 'http://localhost:5173';
const PASSWORD = process.env.E2E_PASSWORD;
if (!PASSWORD) { console.error('Set E2E_PASSWORD to the SEED_PASSWORD of backend/.env'); process.exit(2); }
const shots = process.env.E2E_SHOTS;
const stamp = Date.now();
// A new place for every run, so reports of earlier runs are not nearby.
const PLACE = { latitude: 18.48 + Math.random() * 0.08, longitude: 73.78 + Math.random() * 0.12 };
const problems = [];
let passed = 0;
const ok = (condition, text) => { if (condition) { passed += 1; console.log('  ok   ', text); } else { problems.push(text); console.log('  FAIL ', text); } };

const browser = await chromium.launch();
async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1360, height: 850 }, geolocation: { ...PLACE, accuracy: 12 }, permissions: ['geolocation'], ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => problems.push(`JavaScript error on ${page.url()}: ${e.message}`));
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`); });
  return page;
}
const settle = async (page) => { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(250); };
const shot = async (page, name, fullPage = false) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await settle(page);
  if (fullPage) { const height = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: page.viewportSize().width, height: Math.max(850, height) }); await settle(page); }
  await page.screenshot({ path: `${shots}/${name}.png` });
  if (fullPage) await page.setViewportSize({ width: page.viewportSize().width, height: 850 });
} };
const go = async (page, path) => { await page.goto(URL_ + path); await settle(page); };
async function login(page, email) {
  await go(page, '/login');
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(/\/(citizen|officer|admin)$/); await settle(page);
}
const blank = await open();
/** Draws grey asphalt with a dark hole, or the same asphalt with a flat patch. A test picture, not a photo. */
const generated = async (repaired) => Buffer.from(await blank.evaluate((done) => {
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const x = document.createElement('canvas'); x.width = 800; x.height = 600; const g = x.getContext('2d');
  g.fillStyle = '#85827d'; g.fillRect(0, 0, 800, 600);
  for (let i = 0; i < 26000; i += 1) { const v = 70 + r() * 120; g.fillStyle = `rgba(${v},${v},${v * 0.96},.5)`; g.fillRect(r() * 800, r() * 600, 1 + r() * 4, 1 + r() * 3); }
  g.strokeStyle = '#3b3936'; for (let i = 0; i < 9; i += 1) { g.lineWidth = 1 + r() * 2; g.beginPath(); let px = r() * 800, py = r() * 600; g.moveTo(px, py); for (let k = 0; k < 8; k += 1) { px += (r() - 0.5) * 120; py += (r() - 0.5) * 90; g.lineTo(px, py); } g.stroke(); }
  const blob = (k) => { g.beginPath(); for (let a = 0; a < 6.28; a += 0.22) { const q = k * (0.85 + r() * 0.3); g.lineTo(400 + Math.cos(a) * 190 * q, 320 + Math.sin(a) * 110 * q); } g.closePath(); g.fill(); };
  if (done) { g.fillStyle = '#55534f'; g.fillRect(190, 190, 420, 260); } else { g.fillStyle = '#5b554c'; blob(1.12); g.fillStyle = '#2b2722'; blob(0.95); g.fillStyle = '#15120f'; blob(0.6); }
  return x.toDataURL('image/jpeg', 0.9).split(',')[1];
}, repaired), 'base64');
const photo = { name: 'before.jpg', mimeType: 'image/jpeg', buffer: process.env.E2E_PHOTO ? fs.readFileSync(process.env.E2E_PHOTO) : await generated(false) };
const after = { name: 'after.jpg', mimeType: 'image/jpeg', buffer: process.env.E2E_PHOTO_AFTER ? fs.readFileSync(process.env.E2E_PHOTO_AFTER) : await generated(true) };

async function report(page, { title, description, category }) {
  await go(page, '/citizen/report');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Description').fill(description);
  await page.locator('#photos').setInputFiles(photo);
  await page.getByAltText('Photo 1').waitFor();
  await page.getByRole('button', { name: 'Suggest a category with AI' }).click();
  await page.getByText('Suggested category:').waitFor();
  await page.getByRole('button', { name: 'Use this category' }).click();
  ok((await page.getByLabel('Category', { exact: true }).inputValue()) === category, `AI suggests ${category} for "${title}"`);
  await page.getByRole('button', { name: 'Use my GPS location' }).click();
  await page.getByText('Position found').waitFor();
  await page.getByLabel('Address or landmark').fill('[test] near the temple gate');
  await page.getByLabel('Type of place').selectOption('MAIN_ROAD');
}

try {
  console.log('Public pages');
  const anon = await open();
  for (const [path, heading, name] of [['/', 'Report it once.', 'landing'], ['/about', 'About CivicSense AI', 'about'], ['/contact', 'Contact', 'contact'], ['/login', 'Log in', 'login'], ['/register', 'Create a citizen account', 'register'], ['/nowhere', 'Page not found', null]]) {
    await go(anon, path);
    ok(await anon.getByRole('heading', { level: 1, name: heading }).isVisible(), `${path} opens`);
    if (name) await shot(anon, name, true);
  }
  await go(anon, '/admin/users');
  ok(anon.url().endsWith('/login'), 'a visitor is sent from /admin/users to the login page');
  await go(anon, '/contact');
  await anon.getByRole('button', { name: 'Send message' }).click();
  await anon.getByText('Enter your name').waitFor();
  ok(true, 'the contact form shows server validation messages');
  await anon.getByLabel('Name').fill('Test Visitor'); await anon.getByLabel('Email').fill('visitor@example.test'); await anon.getByLabel('Subject').fill('Test question'); await anon.getByLabel('Message').fill('This message was sent by the end-to-end test.');
  await anon.getByRole('button', { name: 'Send message' }).click();
  await anon.getByText('has been received').waitFor();
  ok(true, 'the contact form stores a message');

  console.log('Citizen');
  const citizen = await open();
  await go(citizen, '/register');
  await citizen.getByLabel('Full name').fill('Test Citizen'); await citizen.getByLabel('Email').fill(`e2e-${stamp}@example.test`);
  await citizen.getByLabel('Password', { exact: true }).fill(PASSWORD); await citizen.getByLabel('Repeat password').fill(PASSWORD);
  await citizen.getByRole('button', { name: 'Create account' }).click();
  await citizen.waitForURL(/\/citizen$/);
  ok(true, 'registration logs the citizen in');
  await go(citizen, '/citizen/report');
  await citizen.getByRole('button', { name: 'Submit complaint' }).click();
  await citizen.getByText('Use at least 5 characters').waitFor();
  ok(true, 'an empty report is refused with messages beside the fields');
  await report(citizen, { title: 'रस्त्यावर मोठा खड्डा', description: 'मंदिराजवळ रस्त्यावर मोठा खड्डा पडला आहे. काल अपघात झाला.', category: 'ROAD_DAMAGE' });
  await shot(citizen, 'citizen-report-filled', true);
  await citizen.getByRole('button', { name: 'Submit complaint' }).click();
  await citizen.waitForURL(/complaints\/[0-9a-f-]{36}$/, { timeout: 60000 });
  await citizen.getByText('has been saved').waitFor();
  const id = citizen.url().split('/').at(-1);
  const path = `/citizen/complaints/${id}`;
  ok(await citizen.getByText('Roads Department').first().isVisible(), 'the complaint reached the Roads Department');
  ok(await citizen.getByText('Language: Marathi').isVisible(), 'the AI analysis is stored (Marathi recognised)');
  ok(await citizen.getByAltText('Photo 1 of the problem').isVisible(), 'the private photo is displayed');

  const second = await open();
  await login(second, 'citizen2@civicsense.test');
  await report(second, { title: 'Pothole near the temple gate', description: 'Large pothole on the road near the temple gate. Dangerous at night.', category: 'ROAD_DAMAGE' });
  await second.getByRole('button', { name: 'Submit complaint' }).click();
  await second.getByText('1 other report is linked').waitFor({ timeout: 60000 });
  ok(true, 'a second citizen\'s report of the same pothole is linked as a duplicate');
  await go(second, path);
  ok(await second.getByText('Complaint not found').isVisible(), 'a citizen cannot open another citizen\'s complaint');

  console.log('Officer');
  const officer = await open();
  await login(officer, 'roads@civicsense.test');
  await shot(officer, 'officer-overview', true);
  await go(officer, '/admin/users');
  ok(officer.url().endsWith('/officer'), 'an officer cannot open the administrator pages');
  const work = `/officer/complaints/${id}`;
  await go(officer, work);
  ok(await officer.getByText('2 independent citizen(s)').first().isVisible(), 'the impact score counts two independent citizens');
  const assign = async () => {
    await officer.getByRole('button', { name: /^(Assign|Reassign)$/ }).click();
    await officer.getByLabel('Responsible officer').selectOption({ index: 1 }); await officer.getByLabel('Field worker').selectOption({ index: 1 });
    await officer.getByRole('dialog').getByRole('button', { name: 'Assign' }).click();
    await officer.getByRole('dialog').waitFor({ state: 'detached' });
    await officer.getByRole('link', { name: 'Update resolution' }).click();
    await officer.getByRole('button', { name: 'Start work' }).click();
    await officer.getByRole('button', { name: 'Mark as resolved' }).waitFor();
  };
  const finish = async () => {
    await officer.getByLabel('Photo', { exact: true }).setInputFiles(after);
    await officer.getByLabel('Work done').fill('Filled and levelled.');
    await officer.getByRole('button', { name: 'Upload evidence' }).click();
    await officer.getByAltText('After the repair').first().waitFor();
    await officer.getByRole('button', { name: 'Mark as resolved' }).click();
    await officer.waitForURL(new RegExp(`${id}$`)); await settle(officer);
  };
  await assign();
  ok(await officer.getByRole('button', { name: 'Mark as resolved' }).isDisabled(), 'the work cannot be finished without an "after" photo');
  await finish();
  await go(officer, work);
  ok(await officer.getByText(/Visible change|Little or no change|Scene match uncertain/).first().isVisible(), 'the before and after photos were compared');
  await shot(officer, 'officer-complaint', true);

  console.log('Verification by the citizen');
  await go(citizen, path);
  await shot(citizen, 'citizen-confirm', false);
  await citizen.getByRole('button', { name: 'No, reopen it' }).click();
  await citizen.getByLabel('What is still wrong?').fill('The edge is still broken.');
  await citizen.getByRole('button', { name: 'Reopen the complaint' }).click();
  await citizen.getByText('The edge is still broken.').first().waitFor();
  ok(true, 'the citizen can reopen the complaint');
  await go(officer, work); await assign();
  ok(await officer.getByRole('button', { name: 'Mark as resolved' }).isDisabled(), 'a new "after" photo is needed after reopening');
  await finish();
  await go(citizen, path);
  await citizen.getByRole('button', { name: 'Yes, it is fixed' }).click();
  await citizen.getByText('Repair confirmed by the citizen').waitFor();
  ok(true, 'the citizen can confirm the repair');
  await shot(citizen, 'citizen-complaint', true);

  console.log('Every page, on a desktop and on a phone');
  const admin = await open();
  await login(admin, 'admin@civicsense.test');
  const pages = {
    citizen: [second, ['', 'report', 'complaints', 'map', 'notifications', 'profile']], officer: [officer, ['', 'complaints', 'workers', 'analytics', 'map', 'notifications', 'profile']],
    admin: [admin, ['', 'complaints', 'users', 'departments', 'analytics', 'sla', 'map', 'settings', 'notifications', 'profile']],
  };
  // The three roles use separate browser windows, so they can run side by side.
  await Promise.all(Object.entries(pages).map(async ([role, [page, list]]) => {
    for (const p of list) {
      await page.setViewportSize({ width: 1360, height: 850 });
      await go(page, `/${role}/${p}`);
      const failed = await page.locator('main [role="alert"]').count();
      ok(!failed && await page.locator('main h1').count() === 1, `/${role}/${p} loads without an error`);
      await shot(page, `${role}-${p || 'overview'}`, p !== 'map');
      await page.setViewportSize({ width: 375, height: 750 }); await page.waitForTimeout(200);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(extra <= 0, `/${role}/${p} fits a phone screen${extra > 0 ? ` (${extra}px too wide)` : ''}`);
      if (['citizen', 'citizen-report'].includes(`${role}${p && `-${p}`}`)) await shot(page, `mobile-${role}-${p || 'overview'}`);
    }
  }));
  await go(admin, `/admin/complaints/${id}`);
  ok(await admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'complaint details fit a phone screen');
  await admin.setViewportSize({ width: 1360, height: 850 });

  console.log('Map views');
  await go(admin, '/admin/map');
  for (const [label, selector] of [['Clusters', '.pin'], ['Heatmap', 'canvas.leaflet-heatmap-layer'], ['Recurring problems', '.pin'], ['Single issues', '.pin']]) {
    await admin.getByRole('button', { name: label }).click(); await settle(admin);
    ok(await admin.locator(selector).count() > 0, `the map shows: ${label}`);
    await shot(admin, `map-${label.toLowerCase().replaceAll(' ', '-')}`);
  }

  console.log('Administration');
  await go(admin, '/admin/users');
  await admin.getByRole('button', { name: 'Add user' }).click();
  await admin.getByLabel('Full name').fill('Test Officer'); await admin.getByLabel('Email').fill(`officer-${stamp}@example.test`); await admin.getByLabel('Department').selectOption({ label: 'Water Supply Department' }); await admin.getByLabel('Temporary password').fill(PASSWORD);
  await admin.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await admin.getByText(`officer-${stamp}@example.test`).waitFor();
  ok(true, 'an administrator can add an officer');
  await admin.getByRole('row', { name: new RegExp(`officer-${stamp}`) }).getByRole('button', { name: 'Deactivate' }).click();
  await admin.getByRole('row', { name: new RegExp(`officer-${stamp}`) }).getByText('Inactive', { exact: true }).waitFor();
  ok(true, 'an administrator can deactivate an officer');

  console.log('Accessibility');
  await second.setViewportSize({ width: 1360, height: 850 });
  await go(second, '/citizen/profile');
  await second.getByRole('checkbox', { name: /High contrast/ }).check(); await settle(second);
  await second.evaluate(() => localStorage.removeItem('civicsense.display')); await second.reload(); await settle(second);
  ok(await second.evaluate(() => document.documentElement.classList.contains('high-contrast')), 'high contrast is stored in the account');
  await shot(second, 'high-contrast');
  await second.getByRole('checkbox', { name: /High contrast/ }).uncheck(); await settle(second);
  await second.reload(); await settle(second);
  await second.keyboard.press('Tab');
  ok(await second.evaluate(() => document.activeElement.textContent) === 'Skip to content', 'the first Tab stop is "Skip to content"');
  await second.getByRole('button', { name: 'Log out' }).click(); await second.waitForURL(/login/);
  ok(true, 'logging out works');
} catch (e) {
  problems.push(e.message.split('\n').slice(0, 6).join(' | '));
}
await browser.close();
console.log(`\n${passed} checks passed, ${problems.length} problem(s)`);
problems.forEach((p) => console.log(' -', p));
process.exit(problems.length ? 1 : 0);
