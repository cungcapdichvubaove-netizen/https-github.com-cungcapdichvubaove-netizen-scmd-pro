import pino from 'pino';
import { AsyncLocalStorage } from 'async_hooks';
import { trace, context } from '@opentelemetry/api';
export const loggerContext = new AsyncLocalStorage();
export const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    formatters: {
        level: (label) => ({ level: label.toUpperCase() }),
    },
    mixin() {
        const ctx = loggerContext.getStore();
        // ENTERPRISE SYNC: Merge AsyncLocalStorage with OpenTelemetry Tracing
        const otelSpan = trace.getSpan(context.active());
        const otelTraceId = otelSpan?.spanContext().traceId;
        return {
            traceId: otelTraceId || ctx?.traceId,
            userId: ctx?.userId,
            tenantId: ctx?.tenantId
        };
    }
});
// Enterprise Metrics Light
export const monitor = {
    recordLatency: (name, duration, labels = {}) => {
        logger.info({
            metric: name,
            durationMs: duration,
            ...labels,
            type: 'LATENCY'
        }, `Metric: ${name} took ${duration}ms`);
    },
    recordError: (name, labels = {}) => {
        logger.error({
            metric: name,
            ...labels,
            type: 'ERROR_RATE'
        }, `Metric Error: ${name}`);
    }
};
