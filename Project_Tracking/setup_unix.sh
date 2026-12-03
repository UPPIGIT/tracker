#!/usr/bin/env bash
set -e

echo "============================================================================"
echo "  Tech Lead Command Center - Automated Setup (macOS / Linux)"
echo "============================================================================"

# 1. Check Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed. Install Node.js LTS (v18+) from https://nodejs.org/"
  exit 1
fi
echo "[OK] Node.js version: $(node -v)"

# 2. Check MongoDB
if command -v mongod >/dev/null 2>&1; then
  echo "[OK] MongoDB binary detected."
else
  echo "[INFO] Local mongod not found in PATH."
  echo "       - macOS (Homebrew): brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community"
  echo "       - Ubuntu/Debian   : sudo apt-get install -y mongodb-org && sudo systemctl enable --now mongod"
  echo "       - Docker          : docker compose up -d"
fi

# 3. Create backend/.env if missing
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -f "$SCRIPT_DIR/backend/.env" ]; then
  cat <<EOF > "$SCRIPT_DIR/backend/.env"
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/tech_lead_hub
EOF
  echo "[OK] Created backend/.env"
else
  echo "[OK] backend/.env already exists."
fi

# 4. Install Backend & Frontend Dependencies
echo "[STEP 1/2] Installing Backend npm packages..."
cd "$SCRIPT_DIR/backend"
npm install

echo "[STEP 2/2] Installing Frontend npm packages..."
cd "$SCRIPT_DIR/frontend"
npm install

echo "============================================================================"
echo "  SETUP COMPLETE!"
echo "  Run ./start_unix.sh to start both Backend (5000) and Frontend (5173)."
echo "============================================================================"
