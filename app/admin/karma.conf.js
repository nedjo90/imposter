/**
 * Karma config to run the OPA5 integration journey headless against a real CAP
 * backend. Runs in CI (GitHub Actions) and locally where Chrome is available:
 *
 *   npm run test:opa --prefix app/admin
 *
 * Puppeteer provides the Chromium binary; the cap-server middleware boots the
 * CAP server (in-memory + seed) and proxies /admin to it.
 */
const puppeteer = require('puppeteer');
const cap = require('./karma/cap-server');

module.exports = async (config) => {
  // Recent puppeteer returns a Promise from executablePath(); older returns a
  // string. Resolve both so CHROME_BIN is always the path, never "[object Promise]".
  process.env.CHROME_BIN = await Promise.resolve(puppeteer.executablePath());
  const capMiddleware = await cap.node();

  config.set({
    frameworks: ['ui5'],
    logLevel: 'INFO',
    ui5: {
      url: 'https://ui5.sap.com',
    },
    plugins: [...config.plugins, capMiddleware],
    middleware: ['cap-proxy'],
    // In a container Chrome runs as root and refuses to start without
    // --no-sandbox (and a small /dev/shm crashes it). Opt in via CHROME_NO_SANDBOX
    // (set by the Docker test stage) so local/CI runs keep the default sandbox.
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    browsers: [process.env.CHROME_NO_SANDBOX ? 'ChromeHeadlessNoSandbox' : 'ChromeHeadless'],
    singleRun: true,
    browserNoActivityTimeout: 180000,
    browserDisconnectTimeout: 120000,
  });
};
