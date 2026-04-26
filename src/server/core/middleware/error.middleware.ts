import { Request, Response, NextFunction } from 'express';
import { logger } from '../logger/index.js';
import { metrics } from '../metrics.js';

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  logger.error({ err, path: req.path }, 'Unhandled Exception Caught in Gateway');
  
  // Record Error Rate Metric
  metrics.record('api_errors', 1, { path: req.path, status: (err.status || 500).toString() });
  
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  
  if (res.headersSent) {
    return next(err);
  }

  res.status(status).json({
    error: {
      message: process.env.NODE_ENV === 'production' && status === 500 ? 'Internal Server Error' : message,
      code: err.code || 'UNKNOWN_ERROR',
      traceId: res.getHeader('x-trace-id') // Include trace ID in error response
    }
  });
}
