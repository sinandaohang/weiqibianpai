#!/bin/zsh
set -eu
cd "$(dirname "$0")"
exec ./启动网页版.command --check-cloud
