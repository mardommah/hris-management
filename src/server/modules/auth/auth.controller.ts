import { Elysia, t } from 'elysia';
import { loginSchema } from '@/shared/validators';
import { AuthService } from './auth.service';
import { HTTP_STATUS, SUCCESS_MESSAGES, ERROR_MESSAGES } from '@/shared/constants';
import { AuthenticationError, ValidationErrorClass } from '@/server/middleware/error-handler';

// Create auth service instance
const authService = new AuthService();

export const authModule = new Elysia({ prefix: '/auth' })
  .post(
    '/login',
    async ({ body, jwt, setCookie, set }) => {
      try {
        // Validate request body
        const validation = loginSchema.safeParse(body);
        if (!validation.success) {
          throw new ValidationErrorClass(
            'Validation failed',
            validation.error.errors.map(err => ({
              field: err.path.join('.'),
              message: err.message,
            }))
          );
        }

        const { email, password } = validation.data;

        // Authenticate user
        const result = await authService.authenticate(email, password);
        
        if (!result.success) {
          throw new AuthenticationError(result.error || ERROR_MESSAGES.INVALID_CREDENTIALS);
        }

        const { user, token } = result.data!;

        // Set JWT token in cookie
        setCookie('auth_token', token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          maxAge: 7 * 24 * 60 * 60, // 7 days
          path: '/',
        });

        set.status = HTTP_STATUS.OK;
        
        return {
          success: true,
          message: SUCCESS_MESSAGES.LOGIN_SUCCESS,
          data: {
            user: {
              id: user.id,
              email: user.email,
              role: user.role,
              branch: user.branch ? {
                id: user.branch.id,
                name: user.branch.name,
              } : undefined,
            },
          },
        };
      } catch (error) {
        throw error;
      }
    },
    {
      body: t.Object({
        email: t.String(),
        password: t.String(),
      }),
      detail: {
        summary: 'User login',
        description: 'Authenticate user with email and password',
        tags: ['Authentication'],
      },
    }
  )

  .post(
    '/logout',
    ({ setCookie, set }) => {
      // Clear auth cookie
      setCookie('auth_token', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 0, // Expire immediately
        path: '/',
      });

      set.status = HTTP_STATUS.OK;
      
      return {
        success: true,
        message: SUCCESS_MESSAGES.LOGOUT_SUCCESS,
      };
    },
    {
      detail: {
        summary: 'User logout',
        description: 'Logout current user',
        tags: ['Authentication'],
      },
    }
  )

  .get(
    '/me',
    async ({ jwt, cookie: { auth_token } }) => {
      try {
        // Verify JWT token from cookie
        const token = auth_token;
        
        if (!token) {
          throw new AuthenticationError(ERROR_MESSAGES.UNAUTHORIZED);
        }

        const payload = await jwt.verify(token);
        
        if (!payload) {
          throw new AuthenticationError(ERROR_MESSAGES.UNAUTHORIZED);
        }

        // Get user data
        const user = await authService.getUserById(payload.userId as string);
        
        if (!user) {
          throw new AuthenticationError('User not found');
        }

        return {
          success: true,
          data: {
            id: user.id,
            email: user.email,
            role: user.role,
            branch: user.branch ? {
              id: user.branch.id,
              name: user.branch.name,
            } : undefined,
          },
        };
      } catch (error) {
        throw error;
      }
    },
    {
      beforeHandle: async ({ jwt, cookie: { auth_token }, set }) => {
        // Check if token exists
        const token = auth_token;
        
        if (!token) {
          set.status = HTTP_STATUS.UNAUTHORIZED;
          return {
            success: false,
            error: ERROR_MESSAGES.UNAUTHORIZED,
            statusCode: HTTP_STATUS.UNAUTHORIZED,
          };
        }

        // Verify token
        const payload = await jwt.verify(token);
        
        if (!payload) {
          set.status = HTTP_STATUS.UNAUTHORIZED;
          return {
            success: false,
            error: ERROR_MESSAGES.UNAUTHORIZED,
            statusCode: HTTP_STATUS.UNAUTHORIZED,
          };
        }
      },
      detail: {
        summary: 'Get current user',
        description: 'Get authenticated user information',
        tags: ['Authentication'],
      },
    }
  )

  .post(
    '/refresh',
    async ({ jwt, cookie: { auth_token }, setCookie }) => {
      try {
        const token = auth_token;
        
        if (!token) {
          throw new AuthenticationError(ERROR_MESSAGES.UNAUTHORIZED);
        }

        // Verify existing token
        const payload = await jwt.verify(token);
        
        if (!payload) {
          throw new AuthenticationError(ERROR_MESSAGES.UNAUTHORIZED);
        }

        // Get user data
        const user = await authService.getUserById(payload.userId as string);
        
        if (!user) {
          throw new AuthenticationError('User not found');
        }

        // Generate new token
        const newToken = await jwt.sign({
          userId: user.id,
          email: user.email,
          role: user.role,
          branchId: user.branchId,
          exp: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60), // 7 days
        });

        // Update cookie with new token
        setCookie('auth_token', newToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          maxAge: 7 * 24 * 60 * 60,
          path: '/',
        });

        return {
          success: true,
          message: 'Token refreshed successfully',
          data: {
            user: {
              id: user.id,
              email: user.email,
              role: user.role,
              branch: user.branch ? {
                id: user.branch.id,
                name: user.branch.name,
              } : undefined,
            },
          },
        };
      } catch (error) {
        throw error;
      }
    },
    {
      beforeHandle: async ({ jwt, cookie: { auth_token }, set }) => {
        const token = auth_token;
        
        if (!token) {
          set.status = HTTP_STATUS.UNAUTHORIZED;
          return {
            success: false,
            error: ERROR_MESSAGES.UNAUTHORIZED,
            statusCode: HTTP_STATUS.UNAUTHORIZED,
          };
        }

        const payload = await jwt.verify(token);
        
        if (!payload) {
          set.status = HTTP_STATUS.UNAUTHORIZED;
          return {
            success: false,
            error: ERROR_MESSAGES.UNAUTHORIZED,
            statusCode: HTTP_STATUS.UNAUTHORIZED,
          };
        }
      },
      detail: {
        summary: 'Refresh token',
        description: 'Refresh authentication token',
        tags: ['Authentication'],
      },
    }
  );