#!/bin/bash
# NeoHRIS - Deploy ke satu / semua target terdaftar
#
# Usage:
#   ./scripts/deploy.sh                    # deploy ke target default (skage-hris)
#   ./scripts/deploy.sh --target neohris   # deploy ke target tertentu
#   ./scripts/deploy.sh -t worker
#   ./scripts/deploy.sh --all              # build sekali, deploy ke semua target
#   ./scripts/deploy.sh --list             # daftar target
#   ./scripts/deploy.sh --skip-build       # pakai dist/ yang sudah ada
#
# Target didefinisikan di deploy/targets.json (nambah target = edit JSON, bukan script ini).

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGETS_FILE="$ROOT_DIR/deploy/targets.json"

TARGET=""
DEPLOY_ALL=false
SKIP_BUILD=false

while [ $# -gt 0 ]; do
  case "$1" in
    -t|--target) TARGET="$2"; shift 2 ;;
    --target=*)  TARGET="${1#*=}"; shift ;;
    --all)       DEPLOY_ALL=true; shift ;;
    --skip-build) SKIP_BUILD=true; shift ;;
    --list)
      node -e "
        const reg = require('$TARGETS_FILE');
        console.log('Target terdaftar (default: ' + reg.default + ')\n');
        for (const t of reg.targets) {
          const mark = t.name === reg.default ? '*' : ' ';
          console.log(\`\${mark} \${t.name.padEnd(12)} \${t.type.padEnd(7)} \${t.url}\`);
          if (t.notes) console.log(\`    \${t.notes}\`);
        }
      "
      exit 0 ;;
    -h|--help) sed -n '2,16p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "❌ Argumen tidak dikenal: $1 (pakai --help)"; exit 1 ;;
  esac
done

if [ ! -f "$TARGETS_FILE" ]; then
  echo "❌ $TARGETS_FILE tidak ditemukan"
  exit 1
fi

# Tentukan daftar target yang akan dideploy
if [ "$DEPLOY_ALL" = true ]; then
  if [ -n "$TARGET" ]; then
    echo "❌ --all dan --target tidak bisa dipakai bersamaan"
    exit 1
  fi
  TARGET_NAMES=$(node -e "console.log(require('$TARGETS_FILE').targets.map(t => t.name).join(' '))")
else
  [ -n "$TARGET" ] || TARGET=$(node -e "console.log(require('$TARGETS_FILE').default)")
  KNOWN=$(node -e "
    const reg = require('$TARGETS_FILE');
    console.log(reg.targets.some(t => t.name === '$TARGET') ? 'yes' : 'no');
  ")
  if [ "$KNOWN" != "yes" ]; then
    echo "❌ Target '$TARGET' tidak terdaftar. Lihat: ./scripts/deploy.sh --list"
    exit 1
  fi
  TARGET_NAMES="$TARGET"
fi

echo "Target: $TARGET_NAMES"

# Deploy ke lebih dari satu target = butuh konfirmasi
COUNT=$(echo $TARGET_NAMES | wc -w)
if [ "$COUNT" -gt 1 ]; then
  read -p "Deploy build saat ini ke $COUNT target di atas? [y/N] " confirm
  [ "$confirm" = "y" ] || { echo "Aborted."; exit 1; }
fi

if [ "$SKIP_BUILD" = false ]; then
  echo ""
  echo "Building client..."
  (cd "$ROOT_DIR" && bun run build:client)
  echo "Building server..."
  (cd "$ROOT_DIR" && bun run build:server)
else
  echo "Skip build — pakai dist/ yang ada."
fi

# Kredensial Cloudflare dari .env (pola sama seperti Makefile)
if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC2046
  export $(grep -v '^#' "$ROOT_DIR/.env" | grep -v '^$' | xargs)
  set +a
fi

for NAME in $TARGET_NAMES; do
  TYPE=$(node -e "console.log(require('$TARGETS_FILE').targets.find(t => t.name === '$NAME').type)")
  echo ""
  echo "=== Deploy $NAME ($TYPE) ==="

  case "$TYPE" in
    pages)
      PROJECT=$(node -e "console.log(require('$TARGETS_FILE').targets.find(t => t.name === '$NAME').project)")
      BRANCH=$(node -e "const t = require('$TARGETS_FILE').targets.find(t => t.name === '$NAME'); console.log(t.branch || 'main')")
      (cd "$ROOT_DIR" && bunx wrangler pages deploy dist --project-name="$PROJECT" --branch="$BRANCH")
      ;;
    worker)
      CONFIG=$(node -e "const t = require('$TARGETS_FILE').targets.find(t => t.name === '$NAME'); console.log(t.config || 'wrangler.toml')")
      (cd "$ROOT_DIR" && bunx wrangler deploy --config "$CONFIG")
      ;;
    *)
      echo "❌ Tipe target '$TYPE' tidak dikenal (pakai 'pages' atau 'worker')"
      exit 1 ;;
  esac

  URL=$(node -e "console.log(require('$TARGETS_FILE').targets.find(t => t.name === '$NAME').url || '')")
  echo "✅ $NAME → $URL"
done

echo ""
echo "🎉 Deploy selesai."
