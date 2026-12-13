import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { apiRouter } from './routes/api';
import { memoryStore } from './store/memoryStore';
import { renderWebStudioHtml } from './utils/webstudioHtml';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  app.use('/api', apiRouter);

  // Serve locally published WebStudio sites at /sites/:slug
  app.get('/sites/:slug', (req, res) => {
    const slug = req.params.slug;
    const match = memoryStore.websites.find(
      (r) => r.item.publishedSlug === slug && r.item.status === 'Live Hosted',
    );
    if (!match) {
      res.status(404).send('<h1>404 — Published WebStudio site not found</h1>');
      return;
    }
    res.type('html').send(renderWebStudioHtml(match.item));
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error('[GROWNEXA API ERROR]', err);
      res.status(500).json({ error: 'Internal server error' });
    },
  );

  return app;
}
