#!/bin/zsh
set -eu
cd "${0:A:h}/frontend"
if [[ -x "$HOME/.nvm/versions/node/v22.23.3/bin/node" ]]; then
  export PATH="$HOME/.nvm/versions/node/v22.23.3/bin:$PATH"
fi
export HAMTRY_SKIP_LIVENESS=1
echo "Starting Hamtry for swipe testing. Keep this window open. Press Control-C to stop."
exec node server/development/dev.js --host localhost --port 5173 --strictPort --open '/#discover'
