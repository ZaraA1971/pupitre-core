#!/usr/bin/env bash
# Source of truth: galerie-vittet-atelier-cf
# → pages = full production package (front + atelier + functions)
# → site  = front-only mirror (no divergent atelier)
# Durable git copy: galerie-vittet/ (must include functions/images/ajouts gate;
# do not exclude a bare "images/ajouts" pattern when tarring — it also matches
# functions/images/ajouts).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PAGES="${GALERIE_PAGES_DIR:-/tmp/galerie-vittet-pages}"
SITE="${GALERIE_SITE_DIR:-/tmp/galerie-vittet-site}"

if [[ ! -d "$ROOT/functions" || ! -f "$ROOT/main.js" ]]; then
  echo "sync-trees: unexpected source tree at $ROOT" >&2
  exit 1
fi

copy_tree() {
  local src="$1" dest="$2"
  mkdir -p "$dest"
  (
    cd "$src"
    tar -cf - \
      --exclude='.wrangler' \
      --exclude='node_modules' \
      --exclude='.git' \
      .
  ) | (
    cd "$dest"
    tar -xf -
  )
}

minify_main() {
  local dest="$1"
  if [[ ! -f "$dest/main.js" ]]; then
    echo "sync-trees: missing $dest/main.js" >&2
    exit 1
  fi
  # Keep repo source readable; ship a minified main.js in deploy/mirror trees.
  npx --yes terser "$dest/main.js" -c -m -o "$dest/main.js" --comments false
  node --check "$dest/main.js"
  echo "→ minified $dest/main.js ($(wc -c < "$dest/main.js" | tr -d ' ') bytes)"
}

echo "→ sync full package to $PAGES"
mkdir -p "$PAGES"
copy_tree "$ROOT" "$PAGES"
# Ghost / retired paths — tar extract does not delete orphans on dest
rm -f "$PAGES/functions/_shared/exposes.js"
rm -f "$PAGES/images/galeristes.webp"
rm -f "$PAGES/images/galerie-galeristes.webp"
rm -f "$PAGES/images/galerie-claude.webp"
# Empty local placeholder (KV serves preview/ via functions/images)
rmdir "$PAGES/images/ajouts/preview" 2>/dev/null || true
rmdir "$ROOT/images/ajouts/preview" 2>/dev/null || true
# Deploy package must keep the KV image gate
if [[ ! -f "$PAGES/functions/images/ajouts/[[path]].js" ]]; then
  echo "sync-trees: missing functions/images/ajouts/[[path]].js in $PAGES" >&2
  exit 1
fi
minify_main "$PAGES"

echo "→ sync front-only mirror to $SITE"
mkdir -p "$SITE"
cp -f "$ROOT/index.html" "$ROOT/main.js" "$ROOT/style.css" "$SITE/"
if [[ -f "$ROOT/i18n.js" ]]; then
  cp -f "$ROOT/i18n.js" "$SITE/"
fi
if [[ -d "$ROOT/fonts" ]]; then
  mkdir -p "$SITE/fonts"
  cp -f "$ROOT/fonts/"*.woff2 "$SITE/fonts/" 2>/dev/null || true
fi
if [[ -d "$ROOT/images" ]]; then
  mkdir -p "$SITE/images"
  (
    cd "$ROOT/images"
    tar -cf - --exclude='ajouts' .
  ) | (
    cd "$SITE/images"
    tar -xf -
  )
fi
rm -f "$SITE/images/galeristes.webp"
rm -f "$SITE/images/galerie-galeristes.webp"
rm -f "$SITE/images/galerie-claude.webp"
rm -rf "$SITE/atelier" "$SITE/data" "$SITE/functions"
minify_main "$SITE"
cat > "$SITE/README.md" <<'MD'
# Galerie Vittet — front mirror only

Do **not** edit this tree as a third CMS copy.

- Durable source (repo): `galerie-vittet/` in the git workspace
- Live edit tree: `/tmp/galerie-vittet-atelier-cf/`
- Production deploy package: `/tmp/galerie-vittet-pages/`
- Sync: `scripts/sync-trees.sh` from the source tree
- `main.js` in this mirror is minified at sync time; edit the git source

Public data plane: same-origin `GET /api/oeuvres` (D1) + `/images/...` (KV / static).
MD

echo "done."
