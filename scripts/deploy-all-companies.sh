#!/bin/bash
# NeoHRIS SaaS - Deploy latest codebase to ALL registered companies
# Usage: ./scripts/deploy-all-companies.sh

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REGISTRY_FILE="$ROOT_DIR/companies/registry.json"

SLUGS=$(node -e "
const reg = require('$REGISTRY_FILE');
console.log(reg.companies.map(c => c.slug).join(' '));
")

if [ -z "$SLUGS" ]; then
  echo "No companies registered yet. Run provision-company.sh first."
  exit 0
fi

echo "Will deploy to: $SLUGS"
read -p "Proceed deploying current build to all companies above? [y/N] " confirm
[ "$confirm" = "y" ] || { echo "Aborted."; exit 1; }

echo "Building client..."
(cd "$ROOT_DIR" && bun run build:client)
echo "Building server..."
(cd "$ROOT_DIR" && bun run build:server)

for SLUG in $SLUGS; do
  echo ""
  echo "=== Deploying $SLUG ==="
  "$ROOT_DIR/scripts/deploy-company.sh" "$SLUG" --skip-build
done

echo ""
echo "🎉 All companies deployed."
