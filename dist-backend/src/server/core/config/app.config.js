/**
 * Application Core Configuration
 * Migrated from Django settings/base.py
 */
export const APP_CONFIG = {
    TIMEZONE: 'Asia/Ho_Chi_Minh',
    // Rate Limiting (Migrated from REST_FRAMEWORK THROTTLING)
    THROTTLE: {
        ANON_LIMIT: 10, // req per minute
        USER_LIMIT: 1000, // req per day
        BURST_LIMIT: 10, // req per minute
        SUSTAINED_LIMIT: 100, // req per hour
    },
    // Security
    SECURITY: {
        CONN_MAX_AGE: 600, // seconds
    },
    // Database Defaults (Reference only, actual values from ENV)
    DATABASE: {
        ENGINE: 'postgresql',
        NAME: 'scmd_lite_db',
        PORT: 5432,
    },
    // Celery/Queue equivalents (BullMQ)
    QUEUE: {
        CONCURRENCY: 3,
        TRIES: 5,
    }
};
