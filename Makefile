# NeoHRIS Makefile
# Build, deploy, and management commands

.PHONY: help install dev run build deploy deploy-all deploy-targets deploy-pages deploy-db deploy-full test test-unit test-integration test-e2e clean db-generate db-migrate db-seed db-studio lint format db-dump provision-company deploy-company deploy-all-companies owner-build owner-dev owner-migrate owner-deploy

# Default target
help:
	@echo "NeoHRIS Management Commands:"
	@echo ""
	@echo "Development:"
	@echo "  make install          Install dependencies"
	@echo "  make run              Start local server with remote Cloudflare D1 (recommended)"
	@echo "  make dev              Start local server with local DB simulation"
	@echo "  make build            Build for production"
	@echo ""
	@echo "Owner console (owner-panel/):"
	@echo "  make owner-dev        Build console + wrangler dev on :8788 (DEV_OWNER_EMAIL bypass, localhost only)"
	@echo "  make owner-build      Bundle tenant migrations + build Svelte console"
	@echo "  make owner-migrate    Apply owner-control-db migrations on REMOTE (requires approval)"
	@echo "  make owner-deploy     Build + deploy owner-panel Worker (requires approval)"
	@echo ""
	@echo "Database:"
	@echo "  make db-generate      Generate migrations"
	@echo "  make db-migrate       Run migrations"
	@echo "  make db-studio        Open Drizzle Studio"
	@echo "  make db-seed          Seed database"
	@echo "  make db-dump          Dump remote D1 database to JSON"
	@echo ""
	@echo "Deployment:"
	@echo "  make deploy-targets   List deploy targets (deploy/targets.json)"
	@echo "  make deploy           Build + deploy to default target (skage-hris)"
	@echo "  make deploy TARGET=x  Build + deploy to target x (skage-hris|neohris|worker)"
	@echo "  make deploy-all       Build once + deploy to ALL targets (asks confirmation)"
	@echo "  make deploy-db        Run migrations on remote DB (requires approval)"
	@echo "  make deploy-full      Migrate + deploy Pages (requires approval)"
	@echo ""
	@echo "Multi-Company (SaaS):"
	@echo "  make provision-company SLUG=x NAME=\"Company\"  Provision new company (D1+Pages)"
	@echo "  make deploy-company SLUG=x                     Deploy one company"
	@echo "  make deploy-all-companies                      Deploy latest build to all companies"
	@echo ""
	@echo "Testing:"
	@echo "  make test             Run all tests"
	@echo "  make test-unit        Run unit tests"
	@echo "  make test-integration Run integration tests"
	@echo "  make test-e2e         Run E2E tests"
	@echo ""
	@echo "Quality:"
	@echo "  make lint             Run linter"
	@echo "  make format           Format code"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean            Clean build artifacts"

# Development
install:
	@echo "Installing dependencies..."
	bun install
	cd src/client && bun install

dev:
	@echo "Starting development server (local simulation)..."
	bun run dev

run:
	@echo "Starting local server with remote Cloudflare D1..."
	bun run build:server
	bun run dev

build:
	@echo "Building for production..."
	bun run build

# Database
db-generate:
	@echo "Generating database migrations..."
	bun run db:generate

db-migrate:
	@echo "Running database migrations..."
	bun run db:migrate

db-studio:
	@echo "Opening Drizzle Studio..."
	bun run db:studio

db-dump:
	@echo "Dumping remote D1 database..."
	@./scripts/dump-database.sh --remote

db-seed:
	@echo "Seeding database..."
	bun run db:seed

# Deployment
deploy:
	@echo "Deploying (target: $(if $(TARGET),$(TARGET),default = skage-hris))..."
	./scripts/deploy.sh $(if $(TARGET),--target $(TARGET),)

deploy-all:
	./scripts/deploy.sh --all

deploy-targets:
	@./scripts/deploy.sh --list

deploy-db:
	@echo "⚠️  Running database migrations on REMOTE — requires explicit approval"
	@echo "Checking pending migrations..."
	@export $$(grep -v '^#' .env | xargs) && bun x wrangler d1 migrations list skage-hris --remote
	@read -p "Apply pending migrations to REMOTE DB? [y/N] " confirm && [ "$$confirm" = "y" ] || (echo "Aborted." && exit 1)
	export $$(grep -v '^#' .env | xargs) && bun x wrangler d1 migrations apply skage-hris --remote

deploy-full: deploy deploy-db
	@echo "✅ Full deployment completed!"

# Multi-Company (SaaS)
provision-company:
	@test -n "$(SLUG)" || (echo "Usage: make provision-company SLUG=maju-jaya NAME=\"PT Maju Jaya\"" && exit 1)
	@test -n "$(NAME)" || (echo "Usage: make provision-company SLUG=maju-jaya NAME=\"PT Maju Jaya\"" && exit 1)
	./scripts/provision-company.sh "$(SLUG)" "$(NAME)"

deploy-company:
	@test -n "$(SLUG)" || (echo "Usage: make deploy-company SLUG=maju-jaya" && exit 1)
	./scripts/deploy-company.sh "$(SLUG)"

deploy-all-companies:
	./scripts/deploy-all-companies.sh

# Owner console
owner-build:
	bun owner-panel/scripts/bundle-migrations.ts
	cd owner-panel/client && bun install && bun run build

owner-dev: owner-build
	@export $$(grep -v '^#' .env | xargs) && cd owner-panel && bunx wrangler dev --port 8788 \
		--var DEV_OWNER_EMAIL:dev@localhost --var CF_ACCOUNT_ID:$$CLOUDFLARE_ACCOUNT_ID --var CF_API_TOKEN:$$CLOUDFLARE_API_TOKEN

owner-migrate:
	@echo "⚠️  Applying owner-control-db migrations on REMOTE"
	@read -p "Proceed? [y/N] " confirm && [ "$$confirm" = "y" ] || (echo "Aborted." && exit 1)
	@export $$(grep -v '^#' .env | xargs) && cd owner-panel && bunx wrangler d1 migrations apply owner-control-db --remote

owner-deploy: owner-build
	@read -p "Deploy owner-panel Worker? [y/N] " confirm && [ "$$confirm" = "y" ] || (echo "Aborted." && exit 1)
	@export $$(grep -v '^#' .env | xargs) && cd owner-panel && bunx wrangler deploy

# Testing
test:
	@echo "Running all tests..."
	bun run test

test-unit:
	@echo "Running unit tests..."
	bun run test:unit

test-integration:
	@echo "Running integration tests..."
	bun run test:integration

test-e2e:
	@echo "Running E2E tests..."
	bun run test:e2e

# Quality
lint:
	@echo "Running linter..."
	bun run lint

format:
	@echo "Formatting code..."
	bun run format

# Cleanup
clean:
	@echo "Cleaning build artifacts..."
	bun run clean
	rm -rf node_modules
	cd src/client && rm -rf node_modules
	@echo "Cleanup complete!"