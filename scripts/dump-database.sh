#!/bin/bash
# NeoHRIS - Dump Cloudflare D1 Database
# Usage: ./scripts/dump-database.sh [--remote|--local]

set -e

DB_NAME="skage-hris"
REMOTE_FLAG="--remote"
OUTPUT_DIR="dumps"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTPUT_FILE="${OUTPUT_DIR}/neohris-dump-${TIMESTAMP}.json"

# Parse args
for arg in "$@"; do
  case $arg in
    --local)
      REMOTE_FLAG="--local"
      ;;
  esac
done

# Create output directory
mkdir -p "$OUTPUT_DIR"

echo "🔄 Dumping database: ${DB_NAME} (${REMOTE_FLAG})"
echo "================================================"
echo ""

TABLES=("users" "branches" "employees" "leave_requests" "leave_history")

json_output='{"dumped_at":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","database":"'"${DB_NAME}"'","tables":{'

first=true
for table in "${TABLES[@]}"; do
  if [ "$first" = true ]; then
    first=false
  else
    json_output+=','
  fi

  echo -n "  📋 ${table}... "

  result=$(bun x wrangler d1 execute "$DB_NAME" $REMOTE_FLAG \
    --command "SELECT * FROM [${table}]" \
    --json 2>/dev/null) || true

  if [ -n "$result" ] && [ "$result" != "null" ]; then
    rows=$(echo "$result" | jq -r '.[0].results // []' 2>/dev/null || echo '[]')
    count=$(echo "$rows" | jq 'length' 2>/dev/null || echo "0")
    echo "✅ ${count} rows"
    json_output+='"'"${table}"'":'"${rows}"
  else
    echo "❌ Failed or empty"
    json_output+='"'"${table}"'":[]'
  fi
done

json_output+='}'

# Save
echo "${json_output}" | jq '.' > "$OUTPUT_FILE" 2>/dev/null || echo "${json_output}" > "$OUTPUT_FILE"

echo ""
echo "================================================"
echo "✅ Dump selesai!"
echo "📁 File: ${OUTPUT_FILE}"
echo "📊 Size: $(du -h "$OUTPUT_FILE" | cut -f1)"
