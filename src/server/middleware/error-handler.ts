import { Elysia } from 'elysia';
import { HTTP_STATUS } from '@/shared/constants';

interface ValidationError {
  field?: string;
  message: string;
}

interface ErrorResponse {
  success: false;
  error: string;
  statusCode: number;
  details?: Record<string, string>;
  timestamp: string;
}

interface ExtendedError extends Error {
  statusCode?: number;
  validationErrors?: ValidationError[];
  code?: string;
}

/**
 * Custom error classes for better error handling
 */
export class AuthenticationError extends Error {
  statusCode = HTTP_STATUS.UNAUTHORIZED;
  constructor(message: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends Error {
  statusCode = HTTP_STATUS.FORBIDDEN;
  constructor(message: string) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class ValidationErrorClass extends Error {
  statusCode = HTTP_STATUS.BAD_REQUEST;
  validationErrors: ValidationError[];
  
  constructor(message: string, errors: ValidationError[] = []) {
    super(message);
    this.name = 'ValidationError';
    this.validationErrors = errors;
  }
}

export class NotFoundError extends Error {
  statusCode = HTTP_STATUS.NOT_FOUND;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  statusCode = HTTP_STATUS.CONFLICT;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class BusinessLogicError extends Error {
  statusCode = HTTP_STATUS.UNPROCESSABLE_ENTITY;
  constructor(message: string) {
    super(message);
    this.name = 'BusinessLogicError';
  }
}

/**
 * Centralized error handler middleware
 */
export const errorHandler = new Elysia().onError(({ error, code }: { error: ExtendedError; code: string }) => {
  console.error('Error:', {
    name: error.name,
    message: error.message,
    stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    validationErrors: error.validationErrors,
    code,
  });
  
  // Determine status code
  const statusCode = error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  
  // Build error response
  const errorResponse: ErrorResponse = {
    success: false,
    error: error.message || 'Internal server error',
    statusCode,
    timestamp: new Date().toISOString(),
  };
  
  // Add validation errors if available
  if (error.validationErrors && error.validationErrors.length > 0) {
    const details: Record<string, string> = {};
    error.validationErrors.forEach(err => {
      if (err.field) {
        details[err.field] = err.message;
      }
    });
    errorResponse.details = details;
  }
  
  // Hide internal errors in production
  if (statusCode === HTTP_STATUS.INTERNAL_SERVER_ERROR && process.env.NODE_ENV === 'production') {
    errorResponse.error = 'Internal server error';
  }
  
  return new Response(JSON.stringify(errorResponse), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
    },
  });
});