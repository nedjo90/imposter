/**
 * Headless QUnit/OPA runner. Boots nothing itself — point it at a running app's
 * QUnit test page and it drives puppeteer's Chromium, hooks QUnit, and prints
 * the pass/fail summary (exit 1 on any failure). Used to actually RUN the front
 * tests locally:
 *
 *   node app/admin/test/qunit-runner.mjs http://localhost:4011/admin-ui/test/unit/unitTests.qunit.html
 */
import puppeteer from 'puppeteer';

const url = process.argv[2];
const timeoutMs = Number(process.argv[3] ?? 120000);
if (!url) {
  console.error('usage: qunit-runner.mjs <test-page-url> [timeoutMs]');
  process.exit(2);
}

const browser = await puppeteer.launch({
  headless: true,
  // Use a system Chromium when provided (e.g. inside the test container).
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('  [pageerror]', e.message));
  page.on('console', (m) => {
    const t = m.text();
    if (/error|fail|exception/i.test(t)) console.error('  [console]', t.slice(0, 200));
  });

  // Hook QUnit as soon as it is defined, before it runs.
  await page.evaluateOnNewDocument(() => {
    window.__results = null;
    const fails = [];
    const tryHook = () => {
      const Q = window.QUnit;
      if (!window.__hooked && Q && typeof Q.log === 'function' && typeof Q.done === 'function') {
        window.__hooked = true;
        Q.log((d) => {
          if (!d.result) {
            fails.push(`${d.module || ''} > ${d.name}: ${d.message || ''} [expected ${JSON.stringify(d.expected)}, actual ${JSON.stringify(d.actual)}]`);
          }
        });
        Q.done((d) => { window.__results = { total: d.total, passed: d.passed, failed: d.failed, runtime: d.runtime, fails }; });
      }
    };
    const iv = setInterval(tryHook, 10);
    setTimeout(() => clearInterval(iv), 60000);
    tryHook();
  });

  console.log(`▶ ${url}`);
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  const handle = await page.waitForFunction(() => window.__results, { timeout: timeoutMs, polling: 200 });
  const r = await handle.jsonValue();

  console.log(`\n  total ${r.total} · passed ${r.passed} · failed ${r.failed} · ${Math.round(r.runtime)}ms`);
  if (r.fails.length) {
    console.log('\n  FAILURES:');
    for (const f of r.fails) console.log('   ✗ ' + f);
  }
  await browser.close();
  process.exit(r.failed > 0 ? 1 : 0);
} catch (err) {
  console.error('RUNNER ERROR:', err.message);
  await browser.close();
  process.exit(1);
}
