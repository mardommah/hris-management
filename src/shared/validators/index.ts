import { z } from 'zod';
import { PATTERNS, ERROR_MESSAGES } from '../constants';

// Base schemas
const emailSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .email(ERROR_MESSAGES.INVALID_EMAIL)
  .regex(PATTERNS.EMAIL, ERROR_MESSAGES.INVALID_EMAIL);

const passwordSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .min(8, 'Password must be at least 8 characters')
  .regex(PATTERNS.PASSWORD, ERROR_MESSAGES.PASSWORD_TOO_WEAK);

const phoneSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .regex(PATTERNS.PHONE, ERROR_MESSAGES.INVALID_PHONE);

const employeeCodeSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .regex(PATTERNS.EMPLOYEE_CODE, ERROR_MESSAGES.EMPLOYEE_CODE_INVALID);

const branchCodeSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .regex(PATTERNS.BRANCH_CODE, ERROR_MESSAGES.BRANCH_CODE_INVALID);

// Date validation
const dateSchema = z.string()
  .min(1, ERROR_MESSAGES.REQUIRED_FIELD)
  .refine((val) => !isNaN(Date.parse(val)), 'Invalid date format');

const noBackdateSchema = z.string()
  .refine((val) => {
    const date = new Date(val);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date >= today;
  }, ERROR_MESSAGES.NO_BACKDATE_LEAVE);

// Authentication validators
export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

// User validators
export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(['superadmin', 'admin']),
  branchId: z.string().uuid().optional(),
});

export const updateUserSchema = z.object({
  email: emailSchema.optional(),
  branchId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});

// Branch validators
export const createBranchSchema = z.object({
  name: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD),
  code: branchCodeSchema,
  address: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD),
  phone: phoneSchema,
});

export const updateBranchSchema = z.object({
  name: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD).optional(),
  address: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD).optional(),
  phone: phoneSchema.optional(),
  isActive: z.boolean().optional(),
});

// Employee validators
export const createEmployeeSchema = z.object({
  employeeCode: employeeCodeSchema,
  fullName: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD),
  email: emailSchema,
  phone: phoneSchema,
  gender: z.enum(['male', 'female']),
  position: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD),
  employmentStatus: z.enum(['permanent', 'contract', 'internship']),
  joinDate: dateSchema,
  leaveQuota: z.number()
    .min(0, 'Leave quota cannot be negative')
    .max(30, 'Leave quota cannot exceed 30 days')
    .optional()
    .default(12),
});

export const updateEmployeeSchema = z.object({
  fullName: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD).optional(),
  phone: phoneSchema.optional(),
  position: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD).optional(),
  leaveQuota: z.number()
    .min(0, 'Leave quota cannot be negative')
    .max(30, 'Leave quota cannot exceed 30 days')
    .optional(),
  isActive: z.boolean().optional(),
});

// Leave validators
export const createLeaveSchema = z.object({
  employeeId: z.string().uuid(),
  startDate: dateSchema.pipe(noBackdateSchema),
  endDate: dateSchema,
  reason: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD),
}).refine((data) => {
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  return end >= start;
}, {
  message: 'End date must be after or equal to start date',
  path: ['endDate'],
});

export const batchLeaveSchema = z.object({
  requests: z.array(createLeaveSchema).max(50, 'Maximum 50 requests per batch'),
});

export const updateLeaveSchema = z.object({
  startDate: dateSchema.pipe(noBackdateSchema).optional(),
  endDate: dateSchema.optional(),
  reason: z.string().min(1, ERROR_MESSAGES.REQUIRED_FIELD).optional(),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    return end >= start;
  }
  return true;
}, {
  message: 'End date must be after or equal to start date',
  path: ['endDate'],
});

export const approveLeaveSchema = z.object({
  notes: z.string().optional(),
});

export const rejectLeaveSchema = z.object({
  reason: z.string().min(1, 'Rejection reason is required'),
});

// CSV import validators
export const csvImportSchema = z.object({
  file: z.instanceof(File).refine((file) => {
    const fileSize = file.size;
    const allowedTypes = ['.csv', '.xlsx', '.xls'];
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    return fileSize <= 10 * 1024 * 1024 && allowedTypes.includes(fileExtension);
  }, 'File must be CSV or Excel and less than 10MB'),
});

// Query parameter validators
export const paginationSchema = z.object({
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
});

export const filterSchema = z.object({
  search: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
});

export const dateRangeSchema = z.object({
  startDate: dateSchema.optional(),
  endDate: dateSchema.optional(),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    return end >= start;
  }
  return true;
}, {
  message: 'End date must be after or equal to start date',
  path: ['endDate'],
});

export const leaveFilterSchema = filterSchema.extend({
  branchId: z.string().uuid().optional(),
  employeeId: z.string().uuid().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  sortBy: z.enum(['startDate', 'submittedAt']).optional().default('submittedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
}).merge(dateRangeSchema);

export const employeeFilterSchema = filterSchema.extend({
  branchId: z.string().uuid().optional(),
  gender: z.enum(['male', 'female']).optional(),
  employmentStatus: z.enum(['permanent', 'contract', 'internship']).optional(),
});

// Helper function to validate data
export const validate = <T>(schema: z.ZodSchema<T>, data: unknown): { success: boolean; data?: T; error?: string } => {
  try {
    const validatedData = schema.parse(data);
    return { success: true, data: validatedData };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0];
      return { success: false, error: `${firstError.path.join('.')}: ${firstError.message}` };
    }
    return { success: false, error: 'Validation failed' };
  }
};

// Type exports
export type LoginRequest = z.infer<typeof loginSchema>;
export type CreateUserRequest = z.infer<typeof createUserSchema>;
export type CreateBranchRequest = z.infer<typeof createBranchSchema>;
export type CreateEmployeeRequest = z.infer<typeof createEmployeeSchema>;
export type CreateLeaveRequest = z.infer<typeof createLeaveSchema>;
export type BatchLeaveRequest = z.infer<typeof batchLeaveSchema>;
export type PaginationQuery = z.infer<typeof paginationSchema>;
export type LeaveFilterQuery = z.infer<typeof leaveFilterSchema>;
export type EmployeeFilterQuery = z.infer<typeof employeeFilterSchema>;