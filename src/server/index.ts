import app from './app';

type Bindings = {
  DB: D1Database;
  JWT_SECRET: string;
};

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
