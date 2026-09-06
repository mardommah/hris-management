import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { jwt } from '@elysiajs/jwt';
import { authModule } from './modules/auth/auth.controller-simple';
import { errorHandler } from './middleware/error-handler';
import { rateLimit } from './middleware/rate-limit';

// Create Elysia app
const app = new Elysia()
  // Global middleware
  .use(cors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'],
    credentials: true,
  }))
  .use(
    jwt({
      name: 'jwt',
      secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
      exp: '7d',
    })
  )
  .use(rateLimit())
  .use(errorHandler)
  
  // Health check
  .get('/', () => ({ 
    status: 'ok', 
    message: 'NeoHRIS API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  }))
  
  // API modules
  .use(authModule)
  
  // Serve static files from client build
  .get('*', ({ path }) => {
    // In production, serve Svelte app
    if (process.env.NODE_ENV === 'production') {
      // Cloudflare Workers will serve static files
      return new Response('Not Found', { status: 404 });
    }
    // In development, redirect to Svelte dev server
    return Response.redirect(`http://localhost:5173${path}`);
  });

// Export for Cloudflare Workers
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Bind database to context
    const appWithDb = app.decorate('db', (req: Request) => {
      // Get database from Cloudflare D1 binding
      return env.DB;
    });
    
    return appWithDb.handle(request);
  },
};

// Cloudflare Workers types
interface Env {
  DB: D1Database;
  STORAGE: R2Bucket;
}

// Start dev server
if (process.env.NODE_ENV !== 'production') {
  const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  
  app.listen(port, () => {
    console.log(`
🚀 NeoHRIS API Server
   Environment: ${process.env.NODE_ENV || 'development'}
   URL: http://localhost:${port}
   Docs: http://localhost:${port}/docs
   Time: ${new Date().toLocaleString()}
    `);
  });
}