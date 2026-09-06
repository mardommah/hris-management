import { Elysia, t } from 'elysia';
import { HTTP_STATUS } from '@/shared/constants';

export const authModule = new Elysia({ prefix: '/auth' })
  .post(
    '/login',
    async ({ body, set }) => {
      try {
        const { email, password } = body;
        
        // Simple auth for testing
        if (email === 'superadmin@neohris.com' && password === 'Admin123!') {
          set.status = HTTP_STATUS.OK;
          
          return {
            success: true,
            message: 'Login successful',
            data: {
              user: {
                id: '00000000-0000-0000-0000-000000000001',
                email: 'superadmin@neohris.com',
                role: 'superadmin',
              },
              token: 'test-jwt-token',
            },
          };
        }
        
        set.status = HTTP_STATUS.UNAUTHORIZED;
        return {
          success: false,
          error: 'Invalid credentials',
          statusCode: HTTP_STATUS.UNAUTHORIZED,
        };
      } catch (error) {
        console.error('Login error:', error);
        set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
        return {
          success: false,
          error: 'Internal server error',
          statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        };
      }
    },
    {
      body: t.Object({
        email: t.String(),
        password: t.String(),
      }),
    }
  )
  
  .post(
    '/logout',
    ({ set }) => {
      set.status = HTTP_STATUS.OK;
      return {
        success: true,
        message: 'Logout successful',
      };
    }
  )
  
  .get(
    '/me',
    async ({ set }) => {
      // Simple user info for testing
      set.status = HTTP_STATUS.OK;
      
      return {
        success: true,
        data: {
          id: '00000000-0000-0000-0000-000000000001',
          email: 'superadmin@neohris.com',
          role: 'superadmin',
        },
      };
    }
  );