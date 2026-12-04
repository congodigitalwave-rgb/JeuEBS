import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { DecodedIdToken } from 'firebase-admin/auth';
import {
  createGameSession,
  executeGameDraw,
  getStatsAuthStatusServer,
  loginStatsPasswordServer,
  resetServerSessionCache,
  setupStatsPasswordServer,
  trackInteractionServer,
  verifyAdminBearerToken,
  verifyDrawSignaturePayload,
} from './src/server/contest-engine.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

async function requireAdminAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const check = await verifyAdminBearerToken(req.headers.authorization);
  if (!check.ok) {
    return res.status(check.status).json({ error: check.error });
  }
  req.user = check.user;
  return next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ebs-fret-maritime-contest', runtime: 'express' });
  });

  app.post('/api/game/session', async (req, res) => {
    try {
      const result = await createGameSession({
        body: req.body,
        clientIp: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
      });
      return res.status(result.status).json(result.payload);
    } catch (error) {
      console.error('Error creating game session:', error);
      return res.status(500).json({ error: 'Impossible de démarrer la session de jeu.' });
    }
  });

  app.post('/api/game/draw', async (req, res) => {
    try {
      const result = await executeGameDraw({
        body: req.body,
        clientIp: getClientIp(req),
      });
      return res.status(result.status).json(result.payload);
    } catch (error) {
      console.error('Error executing game draw:', error);
      return res.status(500).json({ error: 'Erreur lors du tirage sécurisé côté serveur.' });
    }
  });

  app.post('/api/admin/verify-draw', requireAdminAuth, (req: AuthRequest, res) => {
    const verified = verifyDrawSignaturePayload(req.body);
    if (verified.error) {
      return res.status(400).json({ valid: false, error: verified.error });
    }
    return res.json({ valid: verified.valid, verifiedBy: req.user?.email });
  });

  app.post('/api/admin/reset-session-cache', requireAdminAuth, (_req: AuthRequest, res) => {
    resetServerSessionCache();
    return res.json({ ok: true });
  });

  app.post('/api/analytics/track', (req, res) => {
    const result = trackInteractionServer({
      body: req.body,
      clientIp: getClientIp(req),
      headers: {
        'x-nf-geo': req.header('x-nf-geo'),
        'x-nf-country': req.header('x-nf-country'),
        'cf-ipcountry': req.header('cf-ipcountry'),
        'x-vercel-ip-country': req.header('x-vercel-ip-country'),
        'x-appengine-country': req.header('x-appengine-country'),
        'x-country': req.header('x-country'),
        'accept-language': req.header('accept-language'),
      },
      userAgent: String(req.headers['user-agent'] || ''),
    });
    return res.status(result.status).json(result.payload);
  });

  app.get('/api/admin/stats-auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(getStatsAuthStatusServer(req.headers.authorization));
  });

  app.post('/api/admin/stats-auth/setup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = setupStatsPasswordServer({
      body: req.body,
      clientIp: getClientIp(req),
    });
    return res.status(result.status).json(result.payload);
  });

  app.post('/api/admin/stats-auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = loginStatsPasswordServer({
      body: req.body,
      clientIp: getClientIp(req),
    });
    return res.status(result.status).json(result.payload);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EBS Fret Maritime server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
