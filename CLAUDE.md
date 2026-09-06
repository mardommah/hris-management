# NeoHRIS - Project Notes

## Tech Stack
- **Runtime:** Bun v1.1.21+
- **Backend:** Hono (Cloudflare Workers)
- **Frontend:** SvelteKit (Svelte 5, runes mode)
- **Database:** Cloudflare D1 (SQLite) via Drizzle ORM
- **Storage:** Cloudflare R2
- **Auth:** JWT (cookie-based) + bcryptjs

## Conventions
- Server modules follow pattern: `src/server/modules/{name}/{name}.controller.ts`
- Frontend services: `src/client/src/lib/services/{name}.service.ts`
- Shared types: `src/shared/types/index.ts`
- Database schemas: `src/server/db/schema/{name}.schema.ts`
- UI components: `src/client/src/lib/components/ui/`

## Recent Changes
- **2026-09-06:** Added dashboard backend routes (`/dashboard/superadmin`, `/dashboard/admin`) with JWT protection. Created `src/server/modules/dashboard/dashboard.controller.ts`.
- **2026-09-06:** Added branches module (`/branches` CRUD + employee count) at `src/server/modules/branches/branches.controller.ts`.
- **2026-09-06:** Added employees module (`/employees` CRUD + CSV import) at `src/server/modules/employees/employees.controller.ts`.
- **2026-09-06:** Added leave module (`/leaves` CRUD + approve/reject/cancel) at `src/server/modules/leave/leave.controller.ts`.
- **2026-09-06:** Refactored `src/server/index.ts` to use `protectedRoutes` Hono sub-app for all JWT-protected routes.
- **2026-09-07:** Added sidebar collapse functionality for desktop. Sidebar can now be toggled between expanded (w-64) and collapsed (w-16) states. State persisted in localStorage. Updated `src/client/src/routes/+layout.svelte` and `src/client/src/lib/stores/ui.store.ts`.
- **2026-09-07:** Created reusable `Pagination.svelte` component at `src/client/src/lib/components/ui/Pagination.svelte` with page number buttons and ellipsis. Applied to branches, employees, and leaves pages. Fixed `getFilters()` bug in all stores (extra `()` call on `subscribe`).
