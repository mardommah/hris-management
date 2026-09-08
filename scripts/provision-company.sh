#!/bin/bash
# NeoHRIS SaaS - Provision new company (D1 + Pages project + config)
# Usage: ./scripts/provision-company.sh <slug> "<Company Name>"
#   slug: lowercase, alphanumeric + dashes, e.g. "maju-jaya"

set -e

SLUG="$1"
COMPANY_NAME="$2"

if [ -z "$SLUG" ] || [ -z "$COMPANY_NAME" ]; then
  echo "Usage: ./scripts/provision-company.sh <slug> \"<Company Name>\""
  echo "Example: ./scripts/provision-company.sh maju-jaya \"PT Maju Jaya\""
  exit 1
fi

if ! [[ "$SLUG" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]; then
  echo "❌ slug must be lowercase alphanumeric + dashes only (e.g. maju-jaya)"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPANIES_DIR="$ROOT_DIR/companies"
CONFIG_FILE="$COMPANIES_DIR/wrangler.$SLUG.toml"
REGISTRY_FILE="$COMPANIES_DIR/registry.json"
DB_NAME="${SLUG}-hris-db"
PROJECT_NAME="${SLUG}-hris"

if [ -f "$CONFIG_FILE" ]; then
  echo "❌ Company '$SLUG' already provisioned ($CONFIG_FILE exists)"
  exit 1
fi

echo "About to provision:"
echo "  Company:      $COMPANY_NAME"
echo "  Slug:         $SLUG"
echo "  D1 database:  $DB_NAME"
echo "  Pages project: $PROJECT_NAME"
read -p "Proceed? This creates real Cloudflare resources. [y/N] " confirm
[ "$confirm" = "y" ] || { echo "Aborted."; exit 1; }

echo ""
echo "1/5 Creating D1 database..."
CREATE_OUTPUT=$(bunx wrangler d1 create "$DB_NAME" --json)
DB_ID=$(echo "$CREATE_OUTPUT" | grep -o '"uuid": *"[^"]*"' | head -1 | sed 's/.*"uuid": *"\([^"]*\)"/\1/')

if [ -z "$DB_ID" ]; then
  echo "❌ Could not parse database_id from wrangler output:"
  echo "$CREATE_OUTPUT"
  exit 1
fi
echo "✅ D1 database created: $DB_ID"

echo ""
echo "2/5 Generating per-company wrangler config..."
sed -e "s/__SLUG__/$SLUG/g" -e "s/__DB_ID__/$DB_ID/g" \
  "$COMPANIES_DIR/wrangler.template.toml" > "$CONFIG_FILE"
echo "✅ Config written: $CONFIG_FILE"

echo ""
echo "⚠️  Running database migrations on REMOTE — requires explicit approval"
read -p "Apply migrations to new remote DB '$DB_NAME'? [y/N] " confirm_migrate
[ "$confirm_migrate" = "y" ] || { echo "Aborted (config + DB kept, rerun migrations manually later)."; exit 1; }
echo "3/5 Applying migrations..."
bunx wrangler d1 migrations apply "$DB_NAME" --remote --config "$CONFIG_FILE"
echo "✅ Migrations applied"

echo ""
echo "4/5 Creating Cloudflare Pages project..."
bunx wrangler pages project create "$PROJECT_NAME" --production-branch=main
echo "✅ Pages project created: $PROJECT_NAME"

echo ""
echo "5/5 Updating registry..."
TMP_REGISTRY=$(mktemp)
node -e "
const fs = require('fs');
const path = '$REGISTRY_FILE';
const reg = JSON.parse(fs.readFileSync(path, 'utf8'));
reg.companies.push({
  slug: '$SLUG',
  name: '$COMPANY_NAME',
  database_name: '$DB_NAME',
  database_id: '$DB_ID',
  pages_project: '$PROJECT_NAME',
  domain: '${PROJECT_NAME}.pages.dev',
  created_at: new Date().toISOString()
});
fs.writeFileSync(path, JSON.stringify(reg, null, 2) + '\n');
"
echo "✅ Registered in $REGISTRY_FILE"

echo ""
echo "🎉 Company '$COMPANY_NAME' provisioned."
echo "Next steps:"
echo "  1. Set JWT_SECRET secret:  bunx wrangler pages secret put JWT_SECRET --project-name=$PROJECT_NAME"
echo "  2. Seed superadmin:        bun run scripts/seed.ts --remote --config $CONFIG_FILE (or adapt seed script)"
echo "  3. Deploy:                 ./scripts/deploy-company.sh $SLUG"
