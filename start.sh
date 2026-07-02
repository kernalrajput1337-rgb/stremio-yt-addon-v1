#!/usr/bin/env bash
set -e

echo ""
echo "  ============================================================"
echo "   YouTube → Stremio Addon"
echo "  ============================================================"
echo ""

# --- Check for bun ---
if ! command -v bun &> /dev/null; then
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
fi
if ! command -v bun &> /dev/null; then
    echo "  [X] bun not found. Run ./setup.sh first."
    exit 1
fi

# --- Check node_modules ---
if [ ! -d "node_modules" ]; then
    echo "  [!] Dependencies not installed. Running setup first..."
    echo ""
    bun install
    bunx prisma generate
    bunx prisma db push
    echo ""
fi

echo "   Starting addon on http://localhost:3000"
echo ""
echo "   - Config page:  http://localhost:3000"
echo "   - Manifest URL: http://localhost:3000/manifest.json"
echo ""
echo "   Press Ctrl+C to stop the server."
echo "  ============================================================"
echo ""

bun run dev
