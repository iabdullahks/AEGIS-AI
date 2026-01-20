import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface ServiceError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

export const errorHandler = (
  err: ServiceError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  const code = err.code || 'INTERNAL_ERROR';

  logger.error('Error occurred:', {
    statusCode,
    code,
    message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    details: err.details,
  });

  res.status(statusCode).json({
    error: {
      code,
      message,
      details: err.details,
      timestamp: new Date().toISOString(),
    },
  });
};

export class ValidationError extends Error implements ServiceError {
  statusCode = 400;
  code = 'VALIDATION_ERROR';
  details?: any;

  constructor(message: string, details?: any) {
    super(message);
    this.name = 'ValidationError';
    this.details = details;
  }
}

export class NotFoundError extends Error implements ServiceError {
  statusCode = 404;
  code = 'NOT_FOUND';

  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends Error implements ServiceError {
  statusCode = 401;
  code = 'UNAUTHORIZED';

  constructor(message: string) {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error implements ServiceError {
  statusCode = 403;
  code = 'FORBIDDEN';

  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends Error implements ServiceError {
  statusCode = 409;
  code = 'CONFLICT';

  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class InternalError extends Error implements ServiceError {
  statusCode = 500;
  code = 'INTERNAL_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'InternalError';
  }
}

export class ServiceUnavailableError extends Error implements ServiceError {
  statusCode = 503;
  code = 'SERVICE_UNAVAILABLE';

  constructor(message: string) {
    super(message);
    this.name = 'ServiceUnavailableError';
  }
}
