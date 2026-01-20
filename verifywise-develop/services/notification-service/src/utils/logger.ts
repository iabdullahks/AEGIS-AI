import winston from 'winston';
import { config } from '../config';

// Import trace context getter (will be available after tracing.ts is imported)
let getTraceContext: (() => any) | undefined;

// Lazy load to avoid circular dependency
setTimeout(() => {
  try {
    const tracing = require('./tracing');
    getTraceContext = tracing.getTraceContext;
  } catch (error) {
    // Tracing not available yet
  }
}, 0);

// Custom format to include trace context
const traceFormat = winston.format((info) => {
  if (getTraceContext) {
    const context = getTraceContext();
    if (context) {
      info.correlationId = context.correlationId;
      info.spanId = context.spanId;
      info.traceId = context.traceId;
      if (context.parentSpanId) {
        info.parentSpanId = context.parentSpanId;
      }
    }
  }
  return info;
});

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  traceFormat(),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  traceFormat(),
  winston.format.printf(({ timestamp, level, message, correlationId, spanId, ...meta }) => {
    let msg = `${timestamp} [${level}]`;
    if (correlationId && typeof correlationId === 'string') {
      msg += ` [${correlationId.substring(0, 8)}]`;
    }
    if (spanId && typeof spanId === 'string') {
      msg += ` [${spanId.substring(0, 8)}]`;
    }
    msg += `: ${message}`;
    
    // Remove trace fields from meta to avoid duplication
    const { traceId, parentSpanId, ...otherMeta } = meta;
    if (Object.keys(otherMeta).length > 0) {
      msg += ` ${JSON.stringify(otherMeta)}`;
    }
    return msg;
  })
);

export const logger = winston.createLogger({
  level: config.logging.level,
  format: logFormat,
  defaultMeta: { service: config.serviceName },
  transports: [
    new winston.transports.Console({
      format: consoleFormat,
    }),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
    }),
  ],
});

// Create logs directory if it doesn't exist
import fs from 'fs';
import path from 'path';

const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

