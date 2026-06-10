/**
 * Karma middleware that boots the CAP backend (in-memory + seed data) on a
 * random port and proxies the OData service (`/admin`) to it, so the OPA5
 * journey runs against a real server. Mirrors the cap-sflight sample.
 */
const spawn = require('cross-spawn');
const HttpProxy = require('http-proxy');

function spawnServer(cmd, args, cwd, fnIsReady) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      cwd,
      // Force-append (after process.env so these win): the TS custom server
      // (srv/server.ts) needs the tsx loader, and the embedded Imposter engine
      // must stay OFF in tests (no JVM spawn).
      env: Object.assign(
        { PORT: 0, CDS_PLUGIN_UI5_LAZY_LOADING: 'true' },
        process.env,
        {
          CDS_TYPESCRIPT: 'true',
          IMPOSTER_EMBEDDED: 'false',
          // This is a test server: tells @cap-js/console (cds-plugin) to skip its
          // fixed-port websocket so the OPA log stays free of EADDRINUSE noise.
          NODE_ENV: 'test',
          NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import tsx`.trim(),
        },
      ),
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const checkReady = (data) => {
      const url = fnIsReady(data.toString());
      if (url) {
        proc.stdout.removeListener('data', checkReady);
        resolve(url);
      }
    };
    proc.on('close', reject);
    proc.stdout.on('data', checkReady);
    process.on('exit', () => { if (proc) proc.kill(); });
  });
}

function createKarmaMiddleware(serverUrl) {
  const proxy = new HttpProxy({ target: serverUrl });
  const middleware = (logFactory) => {
    const log = logFactory.create('cap-server');
    proxy.on('error', (e) => log.error(e.toString()));
    return (req, res, next) => {
      // Forward only the OData service; NOT /admin-ui (served by karma itself).
      if (req.url === '/admin' || req.url.startsWith('/admin/') || req.url.startsWith('/admin?')) {
        return proxy.web(req, res);
      }
      return next();
    };
  };
  middleware.$inject = ['logger'];
  return { 'middleware:cap-proxy': ['factory', middleware] };
}

async function node() {
  const isReady = (data) => {
    const m = data.match(/server listening on {.*url:.*'(?<url>.+)'.*}/);
    if (m) return new URL(m.groups.url);
  };
  // Dev auth is `dummy` → no credentials needed when proxying.
  const serverUrl = await spawnServer('npx', ['cds', 'serve', '--in-memory'], '../..', isReady);
  return createKarmaMiddleware(serverUrl);
}

module.exports = { node };
