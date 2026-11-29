/**
 * End-to-end smoke test for the BuildAsset frontend.
 *
 * Drives the real app in headless Chrome: performs a live login, walks every
 * page, and exercises the core business rules (cost calculation, CRUD,
 * booking-conflict detection, dispatch transitions).
 *
 *   node scripts/smoke.mjs http://localhost:5173
 */

import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] || 'http://localhost:5173';
const CHROME =
  process.env.CHROME_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const results = [];
const consoleErrors = [];
let step = 'startup';

function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? '  PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 }); // keep the sidebar visible

page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(`console: ${m.text()}`);
});

const waitForText = (t, timeout = 8000) =>
  page.waitForFunction(
    (txt) => (document.body.textContent || '').includes(txt),
    { timeout },
    t
  );

/**
 * Navigate via the sidebar and wait until the route has fully settled:
 * the heading matches AND no spinner is on screen. This avoids racing
 * React's asynchronous list loads.
 */
async function goPage(path, heading) {
  step = `navigate ${path}`;
  await page.click(`a[href="${path}"]`);
  await page.waitForFunction(
    (h, p) => {
      const matches = [...document.querySelectorAll('.page-head h2, .topbar h1')]
        .some((el) => el.textContent === h);
      const onRoute = window.location.pathname === p;
      const loading = Boolean(document.querySelector('.loading-row'));
      return matches && onRoute && !loading;
    },
    { timeout: 10000 },
    heading,
    path
  );
}

/** Open a modal and wait until its form controls are actually rendered. */
async function openModal(minInputs = 0, minSelects = 0) {
  await page.click('.page-head-actions .btn');
  await page.waitForFunction(
    (i, s) =>
      Boolean(document.querySelector('.modal')) &&
      document.querySelectorAll('.modal input').length >= i &&
      document.querySelectorAll('.modal select').length >= s &&
      !document.querySelector('.modal .loading-row'),
    { timeout: 10000 },
    minInputs,
    minSelects
  );
  await sleep(250); // let the open animation finish so clicks land cleanly
}

const rowCount = () =>
  page.$$eval('tbody tr', (n) => n.length).catch(() => 0);

try {
  /* -------------------------------------------------------------- */
  /* 1. Login page                                                   */
  /* -------------------------------------------------------------- */
  step = 'load login page';
  await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 20000 });
  await page.waitForSelector('.login-card', { timeout: 10000 });
  check('Login page renders', true);

  const demoCount = await page.$$eval('.demo-user', (n) => n.length);
  check('Three demo accounts shown', demoCount === 3, `${demoCount} found`);

  /* -------------------------------------------------------------- */
  /* 2. Wrong credentials -> 401                                     */
  /* -------------------------------------------------------------- */
  step = 'wrong password';
  await page.type('.login-card input:nth-of-type(1)', 'admin');
  await page.type('.login-card input[type="password"]', 'wrong-password');
  await page.click('.login-card button[type="submit"]');
  await waitForText('Invalid username or password');
  check('Wrong password returns 401 message', true);

  /* -------------------------------------------------------------- */
  /* 3. Successful login                                             */
  /* -------------------------------------------------------------- */
  step = 'successful login';
  await page.click('.demo-user'); // fills admin / admin123
  await page.click('.login-card button[type="submit"]');
  await page.waitForSelector('.app-shell', { timeout: 10000 });
  check('Login with demo account succeeds', true);

  const hasToken = await page.evaluate(() =>
    Boolean(localStorage.getItem('buildasset.token'))
  );
  check('JWT persisted to localStorage', hasToken);

  await page.waitForFunction(
    () => document.querySelectorAll('.stat-value').length >= 4,
    { timeout: 10000 }
  );
  check('Dashboard renders stat cards', true);

  const barCount = await page.$$eval('.bar-row', (n) => n.length);
  check('Dashboard charts rendered', barCount > 0, `${barCount} bars`);

  /* -------------------------------------------------------------- */
  /* 4. Visit every page                                             */
  /* -------------------------------------------------------------- */
  const pages = [
    ['/contractors', 'Contractors'],
    ['/equipment', 'Equipment'],
    ['/rentals', 'Rental bookings'],
    ['/dispatch', 'Dispatches'],
    ['/dashboard', 'Dashboard'],
  ];

  for (const [path, heading] of pages) {
    try {
      await goPage(path, heading);
      check(`Page renders: ${heading}`, true);
    } catch {
      const actual = await page
        .$eval('.page-head h2, .topbar h1', (n) => n.textContent)
        .catch(() => '<none>');
      check(`Page renders: ${heading}`, false, `got "${actual}"`);
    }
  }

  /* -------------------------------------------------------------- */
  /* 5. Equipment list has data                                      */
  /* -------------------------------------------------------------- */
  await goPage('/equipment', 'Equipment');
  const equipRows = await rowCount();
  check('Equipment list loaded', equipRows >= 10, `${equipRows} rows`);

  /* -------------------------------------------------------------- */
  /* 6. Create a contractor (CRUD: CREATE)                            */
  /* -------------------------------------------------------------- */
  await goPage('/contractors', 'Contractors');
  const before = await rowCount();
  check('Contractor list loaded', before > 0, `${before} rows`);

  await openModal(6, 0);
  const inputs = await page.$$('.modal input');
  await inputs[0].type('Test Runner');
  await inputs[1].type('QA Constructions');
  await inputs[2].type('qa@qaconstructions.in');
  await inputs[3].type('+91 90000 00001');
  await inputs[5].type('Mumbai');

  step = 'submit contractor';
  await page.click('.modal-foot .btn-primary');
  await page.waitForFunction((n) => !document.querySelector('.modal') &&
    document.querySelectorAll('tbody tr').length > n, { timeout: 8000 }, before);
  check('Contractor created (201)', true, `${before} → ${before + 1} rows`);

  /* -------------------------------------------------------------- */
  /* 7. Validation: required fields -> 400                            */
  /* -------------------------------------------------------------- */
  step = 'validation 400';
  await openModal(6, 0);
  await page.click('.modal-foot .btn-primary');
  await waitForText('is required');
  check('Empty form rejected with validation errors', true, '400 Bad Request');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.modal'), {
    timeout: 5000,
  });

  /* -------------------------------------------------------------- */
  /* 8. Rental cost calculation                                      */
  /* -------------------------------------------------------------- */
  step = 'rental cost calc';
  await goPage('/rentals', 'Rental bookings');
  await openModal(0, 2);

  const selects = await page.$$('.modal select');
  await selects[0].select('1'); // contractor
  await selects[1].select('7'); // equipment id 7 — Hitachi ZX200 @ ₹7,400/day
  await sleep(200);

  const preview = await page.$eval('.cost-preview', (n) =>
    n.textContent.replace(/\s+/g, ' ')
  );
  // default range = today .. today+5  =>  6 days  =>  7400 x 6 = 44,400
  check('Cost calculator shows 6 days', preview.includes('6 days'), preview);
  check(
    'Total cost = 7,400 × 6 = ₹44,400',
    preview.includes('44,400'),
    preview.slice(-30)
  );

  step = 'submit rental';
  await page.click('.modal-foot .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.modal'), {
    timeout: 8000,
  });
  check('Rental booking created (201)', true);

  /* -------------------------------------------------------------- */
  /* 9. Overlapping booking -> 409 Conflict                           */
  /* -------------------------------------------------------------- */
  step = 'overlap conflict';
  await openModal(0, 2);
  const selects2 = await page.$$('.modal select');
  await selects2[0].select('2'); // different contractor
  await selects2[1].select('7'); // SAME equipment, overlapping dates
  await sleep(200);
  await page.click('.modal-foot .btn-primary');
  await waitForText('already booked');
  check('Overlapping booking blocked (409)', true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.modal'), {
    timeout: 5000,
  });

  /* -------------------------------------------------------------- */
  /* 10. Dispatch workflow status transition                          */
  /* -------------------------------------------------------------- */
  step = 'dispatch status';
  await goPage('/dispatch', 'Dispatches');
  const dispatchRows = await rowCount();
  check('Dispatch list loaded', dispatchRows > 0, `${dispatchRows} rows`);

  const advanceBtn = await page.$('tbody tr .btn-dark');
  if (advanceBtn) {
    const label = await advanceBtn.evaluate((n) => n.textContent.trim());
    await advanceBtn.click();
    await waitForText('→', 5000).catch(() => null);
    await sleep(600);
    const toastText = await page
      .$$eval('.toast', (ns) => ns.map((n) => n.textContent))
      .catch(() => []);
    check(
      'Dispatch status advanced',
      toastText.some((t) => t.includes('→')),
      `"${label}" → ${toastText.join(' | ') || 'no toast'}`
    );
  } else {
    check('Dispatch status advanced', false, 'no actionable dispatch found');
  }
} catch (err) {
  check(`Smoke test completed during: ${step}`, false, err.message);
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */
const failed = results.filter((r) => !r.ok);

console.log(`\n${results.length - failed.length}/${results.length} checks passed`);

if (consoleErrors.length) {
  console.log('\nBrowser console errors:');
  consoleErrors.slice(0, 10).forEach((e) => console.log('  ! ' + e.slice(0, 300)));
}

await browser.close();
process.exit(failed.length > 0 || consoleErrors.length > 0 ? 1 : 0);
