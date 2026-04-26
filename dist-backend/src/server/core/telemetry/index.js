import { NodeSDK } from '@opentelemetry/sdk-node';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';
import { Resource } from '@opentelemetry/resources';
// FIX: SEMRESATTRS_* đã deprecated từ semantic-conventions 1.x
// Dùng ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION từ stable constants
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION, } from '@opentelemetry/semantic-conventions';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { PrismaInstrumentation } from '@prisma/instrumentation';
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis';
// FIX: Dùng otlp-http (đã có trong deps), bỏ otlp-grpc (không khai báo trong package.json)
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ConsoleSpanExporter } from '@opentelemetry/sdk-trace-node';
diag.setLogger(new DiagConsoleLogger(), process.env.OTEL_DEBUG === 'true' ? DiagLogLevel.INFO : DiagLogLevel.NONE);
const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
const isDebug = process.env.OTEL_DEBUG === 'true';
let sdk = null;
export const startTelemetry = () => {
    if (!otlpEndpoint && !isDebug) {
        return;
    }
    let traceExporter;
    if (otlpEndpoint) {
        traceExporter = new OTLPTraceExporter({ url: `${otlpEndpoint}/v1/traces` });
    }
    else if (isDebug) {
        traceExporter = new ConsoleSpanExporter();
    }
    sdk = new NodeSDK({
        // FIX: Dùng new Resource() thay vì resourceFromAttributes() (đã removed trong sdk-node 0.57+)
        resource: new Resource({
            [ATTR_SERVICE_NAME]: process.env.OTEL_SERVICE_NAME || 'scmd-pro-backend',
            [ATTR_SERVICE_VERSION]: '1.0.0',
            'deployment.environment': process.env.NODE_ENV || 'development',
        }),
        traceExporter,
        instrumentations: [
            new HttpInstrumentation(),
            new ExpressInstrumentation(),
            new IORedisInstrumentation(),
            new PrismaInstrumentation(),
        ],
    });
    sdk.start();
    console.log('🚀 [SCMD-PRO] Enterprise Observability initialized.');
};
process.on('SIGTERM', () => {
    if (sdk) {
        sdk
            .shutdown()
            .then(() => console.log('Tracing terminated'))
            .catch((error) => console.log('Error terminating tracing', error))
            .finally(() => process.exit(0));
    }
});
export default { start: startTelemetry };
