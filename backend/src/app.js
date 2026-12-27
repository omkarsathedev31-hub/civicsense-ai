import { isIP } from 'node:net';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { notFound } from './lib/errors.js';
import { prisma } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.js';
import { analyticsRouter } from './routes/analytics.js';
import { assignmentsRouter, fieldWorkersRouter } from './routes/assignments.js';
import { authRouter } from './routes/auth.js';
import { complaintsRouter } from './routes/complaints.js';
import { filesRouter } from './routes/files.js';
import { mapRouter } from './routes/map.js';
import { notificationsRouter } from './routes/notifications.js';
import { publicRouter } from './routes/public.js';

export const app = express();
app.set('trust proxy', config.trustProxy);
if (config.clientIpHeader) {
  app.use((req, _res, next) => {
    const ip = req.get(config.clientIpHeader);
    if (ip && isIP(ip)) Object.defineProperty(req, 'ip', { value: ip, configurable: true });
    next();
  });
}
app.use(helmet({
  contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:', config.tileOrigin] } },
  // Map servers need to see which site asks for tiles; the path is never sent.
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'not reachable' });
  }
});
app.use('/api/public', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api/files', filesRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/field-workers', fieldWorkersRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/map', mapRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/admin', adminRouter);
if (config.webDir) {
  app.use('/assets', express.static(path.join(config.webDir, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(config.webDir));
  // Page addresses such as /login belong to the React router.
  app.get(/^\/(?!(api|assets)(\/|$))/, (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(config.webDir, 'index.html')));
}
app.use(() => { throw notFound('Address'); });
app.use(errorHandler);
