#!/bin/bash
# NeoHRIS SaaS - Deploy (or redeploy) a single company
# Usage: ./scripts/deploy-company.sh <slug> [--skip-build]

set -e

SLUG="$1"
SKIP_BUILD="$2"

if [ -z "$SLUG" ]; then
  echo "Usage: ./scripts/deploy-company.sh <slug> [--skip-build]"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_FILE="$ROOT_DIR/companies/wrangler.$SLUG.toml"

if [ ! -f "$CONFIG_FILE" ]; then
  echo "❌ No config for company '$SLUG'. Run provision-company.sh first."
  exit 1
fi

PROJECT_NAME=$(grep '^name' "$CONFIG_FILE" | sed -E 's/name = "(.*)"/\1/')

if [ "$SKIP_BUILD" != "--skip-build" ]; then
  echo "Building client..."
  (cd "$ROOT_DIR" && bun run build:client)
  echo "Building server..."
  (cd "$ROOT_DIR" && bun run build:server)
fi

echo "Deploying to Pages project '$PROJECT_NAME'..."
(cd "$ROOT_DIR" && bunx wrangler pages deploy dist --project-name="$PROJECT_NAME" --branch=main --config "$CONFIG_FILE")
echo "✅ Deployed: $SLUG ($PROJECT_NAME)"
