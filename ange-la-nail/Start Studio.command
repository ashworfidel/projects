#!/bin/zsh
# Open the local studio on macOS. No hosting account is needed.
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/node@24/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)' ; then
  printf '%s\n' 'Please install Node.js 24 or newer from https://nodejs.org/ and try again.'
  read -r '?Press Return to close.'
  exit 1
fi
exec node server/launch.mjs

