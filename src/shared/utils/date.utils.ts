/**
 * Date utility functions for NeoHRIS
 * All functions are designed to be reusable and maintainable
 */

import { ERROR_MESSAGES } from '../constants';

// Export types
export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface WorkingDaysResult {
  totalDays: number;
  workingDays: number;
  weekends: number;
  holidays?: number;
}

/**
 * Calculate total days between two dates (inclusive)
 * @param start - Start date
 * @param end - End date
 * @returns Total number of days
 */
export const calculateTotalDays = (start: Date, end: Date): number => {
  const timeDiff = end.getTime() - start.getTime();
  const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
  return Math.max(dayDiff, 1);
};

/**
 * Calculate working days between two dates (excluding weekends)
 * @param start - Start date
 * @param end - End date
 * @returns Working days result object
 */
export const calculateWorkingDays = (start: Date, end: Date): WorkingDaysResult => {
  let workingDays = 0;
  let weekends = 0;
  
  const current = new Date(start);
  current.setHours(0, 0, 0, 0);
  
  const endDate = new Date(end);
  endDate.setHours(0, 0, 0, 0);
  
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    
    // Saturday (6) or Sunday (0)
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekends++;
    } else {
      workingDays++;
    }
    
    current.setDate(current.getDate() + 1);
  }
  
  const totalDays = calculateTotalDays(start, end);
  
  return {
    totalDays,
    workingDays,
    weekends,
  };
};

/**
 * Check if a date is in the past (backdate)
 * @param date - Date to check
 * @returns True if date is in the past
 */
export const isBackdate = (date: Date | string): boolean => {
  const checkDate = typeof date === 'string' ? new Date(date) : date;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  checkDate.setHours(0, 0, 0, 0);
  
  return checkDate < today;
};

/**
 * Check if a date is a weekend
 * @param date - Date to check
 * @returns True if date is Saturday or Sunday
 */
export const isWeekend = (date: Date): boolean => {
  const dayOfWeek = date.getDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
};

/**
 * Format date to YYYY-MM-DD string
 * @param date - Date to format
 * @returns Formatted date string
 */
export const formatDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

/**
 * Parse date string to Date object
 * @param dateString - Date string in YYYY-MM-DD format
 * @returns Date object
 */
export const parseDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/**
 * Validate date range (no backdate, end >= start)
 * @param start - Start date
 * @param end - End date
 * @returns Validation result object
 */
export const validateDateRange = (start: Date, end: Date): { valid: boolean; error?: string } => {
  // Check for backdate
  if (isBackdate(start)) {
    return {
      valid: false,
      error: ERROR_MESSAGES.NO_BACKDATE_LEAVE,
    };
  }
  
  // Check if end date is before start date
  if (end < start) {
    return {
      valid: false,
      error: 'End date must be after or equal to start date',
    };
  }
  
  return { valid: true };
};

/**
 * Get date for specific days ago
 * @param days - Number of days ago
 * @returns Date object
 */
export const getDaysAgo = (days: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(0, 0, 0, 0);
  return date;
};

/**
 * Get current date in YYYY-MM-DD format
 * @returns Current date string
 */
export const getTodayDate = (): string => {
  return formatDate(new Date());
};

/**
 * Get start and end of week for a given date
 * @param date - Date within the week
 * @returns Start and end dates of the week
 */
export const getWeekRange = (date: Date): DateRange => {
  const start = new Date(date);
  const dayOfWeek = start.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  
  start.setDate(start.getDate() + diffToMonday);
  start.setHours(0, 0, 0, 0);
  
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  
  return { startDate: start, endDate: end };
};

/**
 * Get start and end of month for a given date
 * @param date - Date within the month
 * @returns Start and end dates of the month
 */
export const getMonthRange = (date: Date): DateRange => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  start.setHours(0, 0, 0, 0);
  
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  end.setHours(23, 59, 59, 999);
  
  return { startDate: start, endDate: end };
};

/**
 * Add days to a date
 * @param date - Base date
 * @param days - Number of days to add
 * @returns New date
 */
export const addDays = (date: Date, days: number): Date => {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() + days);
  return newDate;
};

/**
 * Check if two date ranges overlap
 * @param range1 - First date range
 * @param range2 - Second date range
 * @returns True if ranges overlap
 */
export const dateRangesOverlap = (range1: DateRange, range2: DateRange): boolean => {
  return (
    (range1.startDate <= range2.endDate && range1.endDate >= range2.startDate) ||
    (range2.startDate <= range1.endDate && range2.endDate >= range1.startDate)
  );
};

/**
 * Convert timestamp to readable date string
 * @param timestamp - Unix timestamp
 * @returns Readable date string
 */
export const timestampToReadableDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

/**
 * Get date difference in days, weeks, months
 * @param start - Start date
 * @param end - End date
 * @returns Object with different time units
 */
export const getDateDifference = (start: Date, end: Date): {
  days: number;
  weeks: number;
  months: number;
  years: number;
} => {
  const timeDiff = Math.abs(end.getTime() - start.getTime());
  
  return {
    days: Math.ceil(timeDiff / (1000 * 3600 * 24)),
    weeks: Math.floor(timeDiff / (1000 * 3600 * 24 * 7)),
    months: Math.floor(timeDiff / (1000 * 3600 * 24 * 30.44)),
    years: Math.floor(timeDiff / (1000 * 3600 * 24 * 365.25)),
  };
};

// Export for easy import
export default {
  calculateTotalDays,
  calculateWorkingDays,
  isBackdate,
  isWeekend,
  formatDate,
  parseDate,
  validateDateRange,
  getDaysAgo,
  getTodayDate,
  getWeekRange,
  getMonthRange,
  addDays,
  dateRangesOverlap,
  timestampToReadableDate,
  getDateDifference,
};