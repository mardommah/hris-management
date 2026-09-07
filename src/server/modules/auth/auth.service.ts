import { hashPassword, verifyPassword } from '@/server/utils/crypto.utils';
import { getDatabase, schema } from '@/server/db';
import { AuthUser } from '@/shared/types';
import { ERROR_MESSAGES } from '@/shared/constants';
import { AuthenticationError, NotFoundError } from '@/server/middleware/error-handler';

interface LoginResult {
  success: boolean;
  data?: {
    user: AuthUser;
    token: string;
  };
  error?: string;
}

interface AuthServiceDependencies {
  db: D1Database;
}

export class AuthService {
  private db: D1Database | null = null;
  
  constructor(db?: D1Database) {
    if (db) {
      this.db = db;
    }
  }
  
  private getDatabase() {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return getDatabase(this.db);
  }
  
  /**
   * Authenticate user with email and password
   */
  async authenticate(email: string, password: string): Promise<LoginResult> {
    try {
      const db = this.getDatabase();
      
      // Find user by email with branch data
      const user = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.email, email),
        with: {
          branch: true,
        },
      });
      
      // Check if user exists
      if (!user) {
        return {
          success: false,
          error: ERROR_MESSAGES.INVALID_CREDENTIALS,
        };
      }
      
      // Check if user is active
      if (!user.isActive) {
        return {
          success: false,
          error: 'Account is inactive',
        };
      }
      
      // Verify password
      const isPasswordValid = await verifyPassword(password, user.passwordHash);
      
      if (!isPasswordValid) {
        return {
          success: false,
          error: ERROR_MESSAGES.INVALID_CREDENTIALS,
        };
      }
      
      // Prepare user data (without password hash)
      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
      };
      
      return {
        success: true,
        data: {
          user: authUser,
          token: '', // Token will be generated in controller
        },
      };
    } catch (error) {
      console.error('Authentication error:', error);
      return {
        success: false,
        error: 'Authentication failed',
      };
    }
  }
  
  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<AuthUser | null> {
    try {
      const db = this.getDatabase();
      
      const user = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.id, userId),
        with: {
          branch: true,
        },
      });
      
      if (!user) {
        return null;
      }
      
      return {
        id: user.id,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
      };
    } catch (error) {
      console.error('Get user error:', error);
      return null;
    }
  }
  
  /**
   * Hash password using PBKDF2 (Web Crypto API)
   */
  async hashPassword(password: string): Promise<string> {
    return hashPassword(password);
  }
  
  /**
   * Verify if password matches hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return verifyPassword(password, hash);
  }
  
  /**
   * Create new user (for initial setup and user management)
   */
  async createUser(data: {
    email: string;
    password: string;
    role: 'superadmin' | 'admin';
    branchId?: string;
  }): Promise<{ success: boolean; userId?: string; error?: string }> {
    try {
      const db = this.getDatabase();
      
      // Validate role-branch relationship
      if (data.role === 'admin' && !data.branchId) {
        return {
          success: false,
          error: 'Branch ID is required for admin users',
        };
      }
      
      if (data.role === 'superadmin' && data.branchId) {
        return {
          success: false,
          error: 'Superadmin cannot be assigned to a branch',
        };
      }
      
      // Check if email already exists
      const existingUser = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.email, data.email),
      });
      
      if (existingUser) {
        return {
          success: false,
          error: ERROR_MESSAGES.UNIQUE_CONSTRAINT,
        };
      }
      
      // Hash password
      const passwordHash = await this.hashPassword(data.password);
      
      // Create user
      const result = await db.insert(schema.users).values({
        email: data.email,
        passwordHash,
        role: data.role,
        branchId: data.branchId,
        isActive: true,
      }).returning();
      
      return {
        success: true,
        userId: result[0].id,
      };
    } catch (error) {
      console.error('Create user error:', error);
      return {
        success: false,
        error: 'Failed to create user',
      };
    }
  }
  
  /**
   * Update user password
   */
  async updatePassword(userId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const db = this.getDatabase();
      
      // Check if user exists
      const user = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.id, userId),
      });
      
      if (!user) {
        return {
          success: false,
          error: ERROR_MESSAGES.RECORD_NOT_FOUND,
        };
      }
      
      // Hash new password
      const passwordHash = await this.hashPassword(newPassword);
      
      // Update password
      await db.update(schema.users)
        .set({ 
          passwordHash,
          updatedAt: new Date(),
        })
        .where((users, { eq }) => eq(users.id, userId));
      
      return {
        success: true,
      };
    } catch (error) {
      console.error('Update password error:', error);
      return {
        success: false,
        error: 'Failed to update password',
      };
    }
  }
  
  /**
   * Deactivate user account
   */
  async deactivateUser(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const db = this.getDatabase();
      
      const result = await db.update(schema.users)
        .set({ 
          isActive: false,
          updatedAt: new Date(),
        })
        .where((users, { eq }) => eq(users.id, userId))
        .returning();
      
      if (result.length === 0) {
        return {
          success: false,
          error: ERROR_MESSAGES.RECORD_NOT_FOUND,
        };
      }
      
      return {
        success: true,
      };
    } catch (error) {
      console.error('Deactivate user error:', error);
      return {
        success: false,
        error: 'Failed to deactivate user',
      };
    }
  }
  
  /**
   * Reactivate user account
   */
  async reactivateUser(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const db = this.getDatabase();
      
      const result = await db.update(schema.users)
        .set({ 
          isActive: true,
          updatedAt: new Date(),
        })
        .where((users, { eq }) => eq(users.id, userId))
        .returning();
      
      if (result.length === 0) {
        return {
          success: false,
          error: ERROR_MESSAGES.RECORD_NOT_FOUND,
        };
      }
      
      return {
        success: true,
      };
    } catch (error) {
      console.error('Reactivate user error:', error);
      return {
        success: false,
        error: 'Failed to reactivate user',
      };
    }
  }
  
  /**
   * Get all users (for user management)
   */
  async getAllUsers(filters?: {
    role?: 'superadmin' | 'admin';
    branchId?: string;
    isActive?: boolean;
  }) {
    try {
      const db = this.getDatabase();
      
      let query = db.select()
        .from(schema.users)
        .leftJoin(schema.branches, (users, branches) => eq(users.branchId, branches.id))
        .$dynamic();
      
      // Apply filters
      const whereConditions = [];
      
      if (filters?.role) {
        whereConditions.push(eq(schema.users.role, filters.role));
      }
      
      if (filters?.branchId) {
        whereConditions.push(eq(schema.users.branchId, filters.branchId));
      }
      
      if (filters?.isActive !== undefined) {
        whereConditions.push(eq(schema.users.isActive, filters.isActive));
      }
      
      if (whereConditions.length > 0) {
        query = query.where(and(...whereConditions));
      }
      
      const results = await query;
      
      // Format results
      return results.map(result => ({
        id: result.users.id,
        email: result.users.email,
        role: result.users.role,
        branch: result.branches ? {
          id: result.branches.id,
          name: result.branches.name,
        } : undefined,
        isActive: result.users.isActive,
        createdAt: result.users.createdAt,
      }));
    } catch (error) {
      console.error('Get all users error:', error);
      return [];
    }
  }
}

// Import Drizzle helpers
import { eq, and } from 'drizzle-orm';