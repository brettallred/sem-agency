#!/bin/bash
# SEM Agency startup script for launchd
set -e

cd "$(dirname "$0")/.."

# Ensure log directory exists
mkdir -p server/data/logs

# Source nvm/fnm if available for Node.js
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

# Try fnm as alternative
if command -v fnm &>/dev/null; then
  eval "$(fnm env)"
fi

# Ensure pnpm is available
export PNPM_HOME="$HOME/Library/pnpm"
export PATH="$PNPM_HOME:$PATH"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
  pnpm install
fi

# Build packages
pnpm build

# Start the server (this blocks — launchd manages the lifecycle)
exec pnpm dev
