# NeoHRIS Makefile
# Build, deploy, and management commands

.PHONY: help install dev build deploy test clean db-migrate db-seed lint format

# Default target
help:
	@echo "NeoHRIS Management Commands:"
	@echo ""
	@echo "Development:"
	@echo "  make install          Install dependencies"
	@echo "  make dev              Start development server"
	@echo "  make build            Build for production"
	@echo ""
	@echo "Database:"
	@echo "  make db-generate      Generate migrations"
	@echo "  make db-migrate       Run migrations"
	@echo "  make db-studio        Open Drizzle Studio"
	@echo "  make db-seed          Seed database"
	@echo ""
	@echo "Deployment:"
	@echo "  make deploy           Deploy to Cloudflare"
	@echo "  make deploy-db        Deploy database only"
	@echo "  make deploy-full      Build + Deploy + Migrate"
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
	@echo "Starting development server..."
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

db-seed:
	@echo "Seeding database..."
	bun run db:seed

# Deployment
deploy:
	@echo "Deploying to Cloudflare..."
	bun run deploy

deploy-db:
	@echo "Deploying database only..."
	wrangler d1 migrations apply neohris-db

deploy-full: build deploy db-migrate
	@echo "Full deployment completed!"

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