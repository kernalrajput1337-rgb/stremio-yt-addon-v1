#!/usr/bin/env bash
set -e

echo ""
echo "  ============================================================"
echo "   YouTube → Stremio Addon — Setup"
echo "  ============================================================"
echo ""

# --- Check for bun ---
if ! command -v bun &> /dev/null; then
    echo "  [!] bun not found. Installing bun..."
    echo ""
    curl -fsSL https://bun.sh/install | bash
    # shellcheck disable=SC1090
    source "$HOME/.bashrc" 2>/dev/null || true
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
    if ! command -v bun &> /dev/null; then
        echo ""
        echo "  [X] Failed to install bun automatically."
        echo "      Please install it manually from https://bun.sh"
        echo "      Then re-run ./setup.sh"
        echo ""
        exit 1
    fi
    echo "  [v] bun installed"
    echo ""
fi

echo "  [1/4] Installing dependencies..."
echo "     bun install"
echo ""
bun install
echo ""

echo "  [2/4] Creating .env file if missing..."
if [ ! -f ".env" ]; then
    cp ".env.example" ".env"
    echo "  [v] .env created from .env.example"
else
    echo "  [v] .env already exists"
fi
echo ""

echo "  [3/4] Generating Prisma client..."
echo "     bunx prisma generate"
echo ""
bunx prisma generate
echo ""

echo "  [4/4] Creating database..."
echo "     bunx prisma db push"
echo ""
bunx prisma db push
echo ""

echo "  ============================================================"
echo "   Setup complete!"
echo "  ============================================================"
echo ""
echo "   Next: run ./start.sh to launch the addon."
echo ""
echo "   Then open http://localhost:3000 in your browser"
echo "   to configure channels and add to Stremio."
echo ""
