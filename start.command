#!/bin/zsh
# Double-click to start Project Hub and open it in your browser.
cd "$(dirname "$0")"
export PATH="$HOME/.nvm/versions/node/v22.13.1/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
PORT=${PORT:-4477}
if ! curl -s -o /dev/null "http://localhost:$PORT/api/config"; then
  node server.mjs &
  sleep 1
fi
open "http://localhost:$PORT"
wait
