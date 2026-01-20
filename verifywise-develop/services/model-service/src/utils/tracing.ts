/**
 * Distributed Tracing for Model Service
 * Handles correlation IDs and distributed tracing across microservices
 */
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
export function setTraceContext(_context: TraceContext): void {
  // This is handled by AsyncLocalStorage in the middleware
}

/**
 * Create a new trace context
 */
export function createTraceContext(
  serviceName: string,
  correlationId?: string,
  parentSpanId?: string
): TraceContext {
  const cid = correlationId || uuidv4();
  return {
    correlationId: cid,
    spanId: uuidv4(),
    parentSpanId,
    traceId: cid,
    serviceName,
    timestamp: new Date().toISOString(),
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
      'X-Trace-ID': context.traceId,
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

  logger.debug('Created child span for operation', {
    operation: operationName,
    correlationId: childContext.correlationId,
    spanId: childContext.spanId,
    parentSpanId: childContext.parentSpanId,
  });

  return childContext;
}

/**
 * Express middleware for distributed tracing
 */
export function tracingMiddleware(serviceName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Extract correlation ID from headers
    const correlationId =
      req.headers['x-correlation-id'] as string ||
      req.headers['x-request-id'] as string ||
      uuidv4();

    const parentSpanId = req.headers['x-span-id'] as string;

    // Create trace context
    const traceContext = createTraceContext(serviceName, correlationId, parentSpanId);

    // Run the rest of the request in the trace context
    traceStorage.run(traceContext, () => {
      // Log incoming request
      logger.info('Incoming request', {
        correlationId: traceContext.correlationId,
        spanId: traceContext.spanId,
        parentSpanId: traceContext.parentSpanId,
        method: req.method,
        path: req.path,
        client: req.ip,
      });

      // Add correlation ID to response headers
      res.setHeader('X-Correlation-ID', traceContext.correlationId);
      res.setHeader('X-Span-ID', traceContext.spanId);

      // Log outgoing response
      res.on('finish', () => {
        logger.info('Outgoing response', {
          correlationId: traceContext.correlationId,
          spanId: traceContext.spanId,
          statusCode: res.statusCode,
          method: req.method,
          path: req.path,
        });
      });

      next();
    });
  };
}

/**
 * Wrap an async function with tracing
 */
export function withTracing<T>(
  operationName: string,
  fn: () => Promise<T>
): Promise<T> {
  const context = getTraceContext();
  if (!context) {
    return fn();
  }

  const childContext = createChildSpan(operationName);
  const startTime = Date.now();

  return traceStorage.run(childContext, async () => {
    try {
      const result = await fn();
      const duration = Date.now() - startTime;
      
      logger.debug('Operation completed', {
        operation: operationName,
        correlationId: childContext.correlationId,
        spanId: childContext.spanId,
        duration,
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error('Operation failed', {
        operation: operationName,
        correlationId: childContext.correlationId,
        spanId: childContext.spanId,
        duration,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      throw error;
    }
  });
}
