import { weather } from './weather.js';
import { registerAddress } from './address.js';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { assistant } from './assistant.js';
import { loadDb } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;

import { register } from './routes.js';
app.disable('x-powered-by');
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '850kb' }));
register(app);
registerAddress(app);
assistant(app);
app.get('/api/health', (_req, res) =>
  res.json({ ok: true, build: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || 'local' }),
);
weather(app);
// serve built web in production
const webDist = path.join(__dirname, '..', '..', 'web', 'dist');
app.use(express.static(webDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(webDist, 'index.html'), (err) => {
    if (err) res.status(404).send('Web not built. Run npm run build in web/.');
  });
});

app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
  loadDb();
  console.log(`[AI村小二] API http://127.0.0.1:${PORT}`);
});
