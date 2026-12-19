#!/bin/zsh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if [[ ! -d node_modules/@supabase/supabase-js ]]; then npm ci; fi
npm run build
target='http://127.0.0.1:3000/'
if [[ "${1:-}" == '--check-cloud' ]]; then
  target+='?check=cloud'
  echo '请在浏览器中登录，点击「检查云端保存」。无需在终端输入账号信息。'
fi
app_ready() {
  curl --noproxy '*' -fsS --max-time 2 http://127.0.0.1:3000/ 2>/dev/null | grep -q '弈序'
}
if app_ready; then
  open "$target"
  exit 0
fi
node server.js &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in {1..30}; do
  if app_ready; then
    open "$target"
    break
  fi
  sleep .3
done
wait "$pid"
