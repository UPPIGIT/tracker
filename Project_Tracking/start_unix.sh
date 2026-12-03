#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Ensure dependencies are installed
if [ ! -d "$SCRIPT_DIR/backend/node_modules" ] || [ ! -d "$SCRIPT_DIR/frontend/node_modules" ]; then
  echo "[INFO] Dependencies not found. Running setup_unix.sh first..."
  bash "$SCRIPT_DIR/setup_unix.sh"
fi

# Ensure backend/.env exists
if [ ! -f "$SCRIPT_DIR/backend/.env" ]; then
  cat <<EOF > "$SCRIPT_DIR/backend/.env"
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/tech_lead_hub
EOF
fi

echo "Starting Tech Lead Command Center..."
echo "Backend API : http://localhost:5000"
echo "Frontend UI : http://localhost:5173"
echo "Press Ctrl+C to stop both servers."

trap 'kill 0' INT TERM EXIT

(cd "$SCRIPT_DIR/backend" && npm start) &
(cd "$SCRIPT_DIR/frontend" && npm run dev) &

wait
