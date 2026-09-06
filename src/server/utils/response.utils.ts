import { ApiResponse, PaginatedResponse } from '@/shared/types';
import { HTTP_STATUS, SUCCESS_MESSAGES } from '@/shared/constants';

/**
 * Create success response
 */
export const successResponse = <T = any>(
  data: T,
  message?: string,
  statusCode: number = HTTP_STATUS.OK
): ApiResponse<T> => {
  return {
    success: true,
    message: message || SUCCESS_MESSAGES.CREATED,
    data,
    statusCode,
  };
};

/**
 * Create error response
 */
export const errorResponse = (
  error: string,
  statusCode: number = HTTP_STATUS.BAD_REQUEST,
  details?: Record<string, string>
): ApiResponse => {
  return {
    success: false,
    error,
    statusCode,
    details,
  };
};

/**
 * Create paginated response
 */
export const paginatedResponse = <T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> => {
  const totalPages = Math.ceil(total / limit);
  
  return {
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
};

/**
 * Create not found response
 */
export const notFoundResponse = (entity: string = 'Record'): ApiResponse => {
  return errorResponse(
    `${entity} not found`,
    HTTP_STATUS.NOT_FOUND
  );
};

/**
 * Create unauthorized response
 */
export const unauthorizedResponse = (message?: string): ApiResponse => {
  return errorResponse(
    message || 'Unauthorized',
    HTTP_STATUS.UNAUTHORIZED
  );
};

/**
 * Create forbidden response
 */
export const forbiddenResponse = (message?: string): ApiResponse => {
  return errorResponse(
    message || 'Access forbidden',
    HTTP_STATUS.FORBIDDEN
  );
};

/**
 * Create validation error response
 */
export const validationErrorResponse = (
  errors: Record<string, string>
): ApiResponse => {
  return errorResponse(
    'Validation failed',
    HTTP_STATUS.BAD_REQUEST,
    errors
  );
};

/**
 * Create conflict response
 */
export const conflictResponse = (message: string): ApiResponse => {
  return errorResponse(
    message,
    HTTP_STATUS.CONFLICT
  );
};

/**
 * Create business logic error response
 */
export const businessErrorResponse = (message: string): ApiResponse => {
  return errorResponse(
    message,
    HTTP_STATUS.UNPROCESSABLE_ENTITY
  );
};

/**
 * Helper to check if response is an error
 */
export const isErrorResponse = (response: ApiResponse): boolean => {
  return !response.success || response.error !== undefined;
};

/**
 * Format database error to API response
 */
export const formatDatabaseError = (error: any): ApiResponse => {
  if (error.code === 'SQLITE_CONSTRAINT') {
    if (error.message.includes('UNIQUE constraint failed')) {
      return conflictResponse('Record already exists');
    }
    if (error.message.includes('FOREIGN KEY constraint failed')) {
      return conflictResponse('Related record not found');
    }
  }
  
  console.error('Database error:', error);
  return errorResponse(
    'Database error occurred',
    HTTP_STATUS.INTERNAL_SERVER_ERROR
  );
};

/**
 * Safe response wrapper for async operations
 */
export const safeResponse = async <T>(
  operation: () => Promise<T>,
  successMessage?: string
): Promise<ApiResponse<T>> => {
  try {
    const data = await operation();
    return successResponse(data, successMessage);
  } catch (error: any) {
    console.error('Operation failed:', error);
    
    // Check for known error types
    if (error.statusCode) {
      return errorResponse(
        error.message || 'Operation failed',
        error.statusCode,
        error.details
      );
    }
    
    // Format database errors
    if (error.code && error.code.includes('SQLITE')) {
      return formatDatabaseError(error);
    }
    
    return errorResponse(
      error.message || 'Internal server error',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
};