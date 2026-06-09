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

process.env.CHROME_BIN = puppeteer.executablePath();

module.exports = async (config) => {
  const capMiddleware = await cap.node();

  config.set({
    frameworks: ['ui5'],
    logLevel: 'INFO',
    ui5: {
      url: 'https://ui5.sap.com',
    },
    plugins: [...config.plugins, capMiddleware],
    middleware: ['cap-proxy'],
    browsers: ['ChromeHeadless'],
    singleRun: true,
    browserNoActivityTimeout: 180000,
    browserDisconnectTimeout: 120000,
  });
};
