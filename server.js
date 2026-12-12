const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT_DIR = __dirname;
const STANDALONE_ROOT = path.join(ROOT_DIR, '.next', 'standalone');

function findStandaloneServer(dir, depth = 0) {
  if (depth > 3 || !fs.existsSync(dir)) return null;

  const directCandidate = path.join(dir, 'server.js');
  if (fs.existsSync(directCandidate) && path.resolve(directCandidate) !== path.resolve(__filename)) {
    return directCandidate;
  }

  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const nested = findStandaloneServer(path.join(dir, entry.name), depth + 1);
    if (nested) return nested;
  }

  return null;
}

function ensureAssetLinkOrCopy(sourcePath, targetPath) {
  if (!fs.existsSync(sourcePath) || fs.existsSync(targetPath)) return;
  try {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.symlinkSync(sourcePath, targetPath, 'dir');
  } catch {
    try {
      fs.cpSync(sourcePath, targetPath, { recursive: true });
    } catch {
      // Non-fatal on read-only layers when assets were already staged externally.
    }
  }
}

function startFallbackNextServer() {
  const next = require('next');
  const hostname = process.env.HOSTNAME || '0.0.0.0';
  const port = parseInt(process.env.PORT || '3000', 10);

  const app = next({ dev: false, dir: ROOT_DIR, hostname, port });
  const handle = app.getRequestHandler();

  app
    .prepare()
    .then(() => {
      http
        .createServer((req, res) => {
          handle(req, res).catch((err) => {
            console.error('[server.js] request error:', err);
            res.statusCode = 500;
            res.end('Internal Server Error');
          });
        })
        .listen(port, hostname, () => {
          console.log(`> Ready on http://${hostname}:${port}`);
        });
    })
    .catch((err) => {
      console.error('[server.js] failed to start Next.js server:', err);
      process.exit(1);
    });
}

process.env.NODE_ENV = 'production';
process.env.HOSTNAME = process.env.HOSTNAME || '0.0.0.0';
process.env.PORT = process.env.PORT || '3000';

const standaloneServer = findStandaloneServer(STANDALONE_ROOT);

if (standaloneServer) {
  const standaloneDir = path.dirname(standaloneServer);
  ensureAssetLinkOrCopy(
    path.join(ROOT_DIR, '.next', 'static'),
    path.join(standaloneDir, '.next', 'static')
  );
  ensureAssetLinkOrCopy(
    path.join(ROOT_DIR, 'public'),
    path.join(standaloneDir, 'public')
  );
  require(standaloneServer);
} else {
  startFallbackNextServer();
}
