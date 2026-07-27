#!/usr/bin/env bash
# 兼容旧路径，实际执行项目根目录 dist.sh
exec "$(cd "$(dirname "$0")/.." && pwd)/dist.sh" "$@"
