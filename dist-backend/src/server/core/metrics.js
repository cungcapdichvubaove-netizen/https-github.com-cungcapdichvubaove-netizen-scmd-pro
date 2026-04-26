import { logger } from './logger/index.js';
class MetricsCollector {
    static instance;
    metrics = new Map();
    startTime = new Date();
    constructor() { }
    static getInstance() {
        if (!MetricsCollector.instance) {
            MetricsCollector.instance = new MetricsCollector();
        }
        return MetricsCollector.instance;
    }
    record(name, value, labels = {}) {
        const key = `${name}${JSON.stringify(labels)}`;
        const current = this.metrics.get(key) || {
            count: 0,
            sum: 0,
            min: Infinity,
            max: -Infinity,
            lastUpdated: new Date()
        };
        current.count++;
        current.sum += value;
        current.min = Math.min(current.min, value);
        current.max = Math.max(current.max, value);
        current.lastUpdated = new Date();
        this.metrics.set(key, current);
        // Log for external log-based aggregation (Prometheus/Datadog standard)
        if (value > 1000) { // Log slow operations (>1s) as warnings
            logger.warn({ metric: name, value, ...labels, type: 'METRIC_THRESHOLD_EXCEEDED' }, `Large metric value recorded for ${name}`);
        }
    }
    getSnapshot() {
        const uptime = (Date.now() - this.startTime.getTime()) / 1000;
        const memory = process.memoryUsage();
        return {
            uptimeSeconds: uptime,
            timestamp: new Date().toISOString(),
            process: {
                memoryHeapUsedMB: Math.round(memory.heapUsed / 1024 / 1024),
                memoryHeapTotalMB: Math.round(memory.heapTotal / 1024 / 1024),
                memoryRSSMB: Math.round(memory.rss / 1024 / 1024),
            },
            metrics: Array.from(this.metrics.entries()).map(([key, val]) => ({
                key,
                avg: val.count > 0 ? val.sum / val.count : 0,
                ...val
            }))
        };
    }
}
export const metrics = MetricsCollector.getInstance();
