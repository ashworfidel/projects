#!/bin/zsh
# Mac helper for the private local studio. It never connects to the hosted database.
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/node@24/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)'; then
  printf '%s\n' 'Open the studio on a computer with Node.js 24 or newer.'
  if [[ -t 0 ]]; then read -r '?Press Return to close.'; fi
  exit 1
fi
studio_folder=$(node --input-type=module -e 'import { localDirectory } from "./server/local-data.mjs"; console.log(localDirectory())')
if [[ ! -f "$studio_folder/studio.sqlite" ]]; then
  printf '%s\n' 'Start Studio once on this Mac before making a backup.'
  if [[ -t 0 ]]; then read -r '?Press Return to close.'; fi
  exit 1
fi
if ! node server/backup.mjs; then
  printf '%s\n' 'The backup could not be verified. Keep the studio folder and your previous backups.'
  if [[ -t 0 ]]; then read -r '?Press Return to close.'; fi
  exit 1
fi
printf '%s\n' 'Keep your backups private. To restore this studio you also need the separate AUTHENTICATOR.key in .studio-data.'
if [[ -t 0 && -z "${STUDIO_NO_BROWSER:-}" ]]; then
  /usr/bin/open "${BACKUP_DIR:-$studio_folder/backups}"
  read -r '?Press Return to close.'
fi
