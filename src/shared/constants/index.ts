// Application constants

// Roles
export const ROLES = {
  SUPERADMIN: 'superadmin',
  ADMIN: 'admin',
} as const;

// Leave statuses
export const LEAVE_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
} as const;

// Gender options
export const GENDERS = {
  MALE: 'male',
  FEMALE: 'female',
} as const;

// Employment statuses
export const EMPLOYMENT_STATUS = {
  PERMANENT: 'permanent',
  CONTRACT: 'contract',
  INTERNSHIP: 'internship',
} as const;

// Default pagination
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// Leave quota
export const DEFAULT_LEAVE_QUOTA = 12;
export const MIN_LEAVE_QUOTA = 0;
export const MAX_LEAVE_QUOTA = 30;

// Date formats
export const DATE_FORMAT = 'YYYY-MM-DD';
export const DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';

// File upload
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
export const ALLOWED_FILE_TYPES = ['.csv', '.xlsx', '.xls'];

// Validation regex patterns
export const PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE: /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/,
  PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
  EMPLOYEE_CODE: /^[A-Z]{3}[0-9]{3,6}$/,
  BRANCH_CODE: /^[A-Z]{3}[0-9]{3}$/,
};

// Error messages
export const ERROR_MESSAGES = {
  // Authentication
  INVALID_CREDENTIALS: 'Invalid email or password',
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'Access forbidden',
  SESSION_EXPIRED: 'Session expired',
  
  // Validation
  REQUIRED_FIELD: 'This field is required',
  INVALID_EMAIL: 'Invalid email format',
  INVALID_PHONE: 'Invalid phone number',
  PASSWORD_TOO_WEAK: 'Password must contain at least 8 characters, including uppercase, lowercase, number and special character',
  EMPLOYEE_CODE_INVALID: 'Employee code must be in format: ABC123',
  BRANCH_CODE_INVALID: 'Branch code must be in format: ABC123',
  
  // Business logic
  INSUFFICIENT_LEAVE_QUOTA: 'Insufficient leave quota',
  PENDING_LEAVE_EXISTS: 'Employee has pending leave request',
  OVERLAPPING_LEAVE: 'Leave dates overlap with existing approved leave',
  NO_BACKDATE_LEAVE: 'Cannot submit backdate leave request',
  CANNOT_EDIT_APPROVED: 'Cannot edit approved leave request',
  CANNOT_CANCEL_PROCESSED: 'Cannot cancel processed leave request',
  BRANCH_HAS_EMPLOYEES: 'Cannot delete branch with active employees',
  
  // Database
  UNIQUE_CONSTRAINT: 'Record with this value already exists',
  FOREIGN_KEY_CONSTRAINT: 'Related record not found',
  RECORD_NOT_FOUND: 'Record not found',
};

// Success messages
export const SUCCESS_MESSAGES = {
  // Generic
  CREATED: 'Record created successfully',
  UPDATED: 'Record updated successfully',
  DELETED: 'Record deleted successfully',
  
  // Authentication
  LOGIN_SUCCESS: 'Login successful',
  LOGOUT_SUCCESS: 'Logout successful',
  
  // Leave
  LEAVE_SUBMITTED: 'Leave request submitted successfully',
  LEAVE_APPROVED: 'Leave request approved',
  LEAVE_REJECTED: 'Leave request rejected',
  LEAVE_CANCELLED: 'Leave request cancelled',
  
  // Import/Export
  IMPORT_SUCCESS: 'Import completed successfully',
  EXPORT_SUCCESS: 'Export completed successfully',
};

// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
};

// Cache TTL (in seconds)
export const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 1800, // 30 minutes
};

// Rate limiting
export const RATE_LIMIT = {
  WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  MAX_REQUESTS: 100,
};

// Session
export const SESSION_CONFIG = {
  JWT_EXPIRES_IN: '7d',
  COOKIE_NAME: 'auth_token',
  COOKIE_MAX_AGE: 7 * 24 * 60 * 60, // 7 days in seconds
};

// CSV headers for import
export const CSV_HEADERS = {
  BRANCHES: ['name', 'code', 'address', 'phone'],
  EMPLOYEES: ['employee_code', 'full_name', 'email', 'phone', 'gender', 'position', 'employment_status', 'join_date', 'branch_code'],
};