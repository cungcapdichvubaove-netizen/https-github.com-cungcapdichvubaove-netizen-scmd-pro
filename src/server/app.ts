import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { createRouter } from './routes.js';
import { 
  apiRateLimiter as limiter, 
  authRateLimiter as authLimiter, 
  sosRateLimiter as criticalLimiter 
} from './core/middleware/rate-limit.middleware.js';
import { correlationMiddleware } from './core/middleware/correlation.middleware.js';
import { errorHandler } from './core/middleware/error.middleware.js';
import { logger } from './core/logger/index.js';

// No global __filename needed here

export { limiter, criticalLimiter, authLimiter };

export async function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: false,
  }));
  app.use(correlationMiddleware);

  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:3000'];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const isAllowed = allowedOrigins.some(allowed => {
        if (allowed.includes('*')) {
          const regex = new RegExp('^' + allowed.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$');
          return regex.test(origin);
        }
        return allowed === origin;
      });

      if (isAllowed || process.env.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true
  }));

  app.use(express.json());

  // Health Check - MUST be before createRouter to avoid auth middleware
  const healthHandler = (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      env: process.env.NODE_ENV,
      service: process.env.SERVICE_TYPE || 'ALL'
    });
  };
  app.get('/api/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  // Tenant Context Middleware
  app.use((req, _res, next) => {
    const tenantHeader = req.headers['x-tenant-id'] as string;
    if (tenantHeader) {
      (req as any).subdomain = tenantHeader;
    } else {
      const host = req.headers.host || '';
      const hostname = host.split(':')[0] || '';
      const subdomain = hostname.split('.')[0];
      if (subdomain && subdomain !== 'localhost' && subdomain !== 'www' && !hostname.includes('.run.app')) {
        (req as any).subdomain = subdomain;
      }
    }
    next();
  });

  // API Routes
  app.use('/api/v1', createRouter());
  app.use('/api', createRouter()); // Fallback for plain /api routes

  // Centralized Error Handling
  app.use('/api', errorHandler);

  // Serve Frontend
  if (process.env.NODE_ENV !== 'production') {
    logger.info('🔧 Using Vite middleware (Development Mode)');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    logger.info('🚀 Serving Static Files (Production Mode)');
    const distPath = path.join(process.cwd(), 'dist');
    const publicPath = path.join(process.cwd(), 'public');

    // Serve static assets
    app.use(express.static(distPath));
    app.use(express.static(publicPath));

    // SPA fallback: serves index.html for any route that isn't an API or asset
    app.get('*', (req: Request, res: Response) => {
      // Don't serve API routes as HTML
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: `API route ${req.path} not found` });
      }

      // First check if index.html exists in dist
      const indexDist = path.join(distPath, 'index.html');
      const indexRoot = path.join(process.cwd(), 'index.html');

      if (fs.existsSync(indexDist)) {
        return res.sendFile(indexDist);
      } else if (fs.existsSync(indexRoot)) {
        // In some environments, index.html might still be in root
        return res.sendFile(indexRoot);
      }

      res.status(404).json({ error: 'Frontend build not found. Please run build.' });
    });
  }

  return app;
}