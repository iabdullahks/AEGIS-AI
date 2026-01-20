import winston from 'winston';
import { config } from '../config';

// Custom format to add trace context
const addTraceContext = winston.format((info) => {
  // Import dynamically to avoid circular dependency
  try {
    const { getTraceContext } = require('./tracing');
    const traceContext = getTraceContext();
    if (traceContext) {
      info.correlationId = traceContext.correlationId;
      info.spanId = traceContext.spanId;
      info.traceId = traceContext.traceId;
    }
  } catch (error) {
    // Tracing not available yet
  }
  return info;
});

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  addTraceContext(),
  winston.format.json()
);

export const logger = winston.createLogger({
  level: config.logLevel,
  format: logFormat,
  defaultMeta: { service: 'model-service' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(
          ({ level, message, timestamp, correlationId, spanId, ...metadata }) => {
            let msg = `${timestamp} [${level}]`;
            if (correlationId) {
              msg += ` [${correlationId}]`;
            }
            msg += `: ${message}`;
            
            // Remove service from metadata as it's in defaultMeta
            const { service, ...rest } = metadata;
            if (Object.keys(rest).length > 0) {
              msg += ` ${JSON.stringify(rest)}`;
            }
            return msg;
          }
        )
      ),
    }),
  ],
});

// Add file transport in production
if (config.nodeEnv === 'production') {
  logger.add(
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
    })
  );
  logger.add(
    new winston.transports.File({
      filename: 'logs/combined.log',
    })
  );
}
