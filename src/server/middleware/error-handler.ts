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

export const errorHandler = async (c: any, next: any) => {
  try {
    await next();
  } catch (err) {
    const error = err as ExtendedError;
    console.error('Error:', {
      name: error.name,
      message: error.message,
      stack: error.stack,
      validationErrors: error.validationErrors,
    });
    
    const statusCode = error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
    
    const errorResponse: ErrorResponse = {
      success: false,
      error: error.message || 'Internal server error',
      statusCode,
      timestamp: new Date().toISOString(),
    };
    
    if (error.validationErrors && error.validationErrors.length > 0) {
      const details: Record<string, string> = {};
      error.validationErrors.forEach(err => {
        if (err.field) {
          details[err.field] = err.message;
        }
      });
      errorResponse.details = details;
    }
    
    if (statusCode === HTTP_STATUS.INTERNAL_SERVER_ERROR) {
      errorResponse.error = 'Internal server error';
    }
    
    return c.json(errorResponse, statusCode as any);
  }
};
