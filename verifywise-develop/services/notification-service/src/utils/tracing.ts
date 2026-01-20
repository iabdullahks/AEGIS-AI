import { v4 as uuidv4 } from 'uuid';
import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';

export interface TraceContext {
  correlationId: string;
  spanId: string;
  parentSpanId?: string;
  traceId: string;
  serviceName: string;
  timestamp: string;
}

// Store trace context in async local storage
import { AsyncLocalStorage } from 'async_hooks';
const traceStorage = new AsyncLocalStorage<TraceContext>();

/**
 * Get current trace context
 */
export function getTraceContext(): TraceContext | undefined {
  return traceStorage.getStore();
}

/**
 * Set trace context
 */
export function setTraceContext(context: TraceContext): void {
  traceStorage.enterWith(context);
}

/**
 * Generate a new trace context
 */
export function createTraceContext(
  serviceName: string,
  correlationId?: string,
  parentSpanId?: string
): TraceContext {
  return {
    correlationId: correlationId || uuidv4(),
    spanId: uuidv4(),
    parentSpanId,
    traceId: correlationId || uuidv4(),
    serviceName,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Express middleware for distributed tracing
 */
export function tracingMiddleware(serviceName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Extract correlation ID from headers
    const correlationId =
      (req.headers['x-correlation-id'] as string) ||
      (req.headers['x-request-id'] as string) ||
      uuidv4();

    const parentSpanId = req.headers['x-span-id'] as string;

    // Create trace context
    const traceContext = createTraceContext(serviceName, correlationId, parentSpanId);

    // Store in async local storage
    traceStorage.run(traceContext, () => {
      // Add correlation ID to response headers
      res.setHeader('X-Correlation-ID', traceContext.correlationId);
      res.setHeader('X-Span-ID', traceContext.spanId);

      // Log request with trace context
      logger.info(`Incoming request: ${req.method} ${req.path}`, {
        correlationId: traceContext.correlationId,
        spanId: traceContext.spanId,
        parentSpanId: traceContext.parentSpanId,
        method: req.method,
        path: req.path,
        ip: req.ip,
      });

      // Log response
      const originalSend = res.send;
      res.send = function (data: any) {
        logger.info(`Outgoing response: ${req.method} ${req.path}`, {
          correlationId: traceContext.correlationId,
          spanId: traceContext.spanId,
          statusCode: res.statusCode,
          method: req.method,
          path: req.path,
        });
        return originalSend.call(this, data);
      };

      next();
    });
  };
}

/**
 * Add trace headers to outgoing HTTP requests
 */
export function addTraceHeaders(headers: Record<string, string> = {}): Record<string, string> {
  const context = getTraceContext();
  if (context) {
    return {
      ...headers,
      'X-Correlation-ID': context.correlationId,
      'X-Span-ID': context.spanId,
      'X-Parent-Span-ID': context.spanId,
    };
  }
  return headers;
}

/**
 * Create a child span for a specific operation
 */
export function createChildSpan(operationName: string): TraceContext {
  const parentContext = getTraceContext();
  if (!parentContext) {
    throw new Error('No parent trace context found');
  }

  const childContext: TraceContext = {
    correlationId: parentContext.correlationId,
    spanId: uuidv4(),
    parentSpanId: parentContext.spanId,
    traceId: parentContext.traceId,
    serviceName: parentContext.serviceName,
    timestamp: new Date().toISOString(),
  };

  logger.debug(`Created child span for operation: ${operationName}`, {
    correlationId: childContext.correlationId,
    spanId: childContext.spanId,
    parentSpanId: childContext.parentSpanId,
    operation: operationName,
  });

  return childContext;
}

/**
 * Trace an async operation
 */
export async function traceOperation<T>(
  operationName: string,
  fn: () => Promise<T>
): Promise<T> {
  const childContext = createChildSpan(operationName);
  const startTime = Date.now();

  try {
    const result = await traceStorage.run(childContext, fn);
    const duration = Date.now() - startTime;

    logger.info(`Operation completed: ${operationName}`, {
      correlationId: childContext.correlationId,
      spanId: childContext.spanId,
      operation: operationName,
      duration,
      success: true,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(`Operation failed: ${operationName}`, {
      correlationId: childContext.correlationId,
      spanId: childContext.spanId,
      operation: operationName,
      duration,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    });

    throw error;
  }
}
