#!/bin/zsh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
node db/setup.js
