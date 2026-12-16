#!/bin/bash
# 房语AI大学生工作台 · macOS / Linux 一键启动
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "没有找到 Node.js，请先安装 Node.js 18 或更高版本：https://nodejs.org/"
  exit 1
fi

NODE_VER=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VER" -lt 18 ] 2>/dev/null; then
  echo "Node.js 版本过低（$(node -v)），需要 18 或更高版本。"
  exit 1
fi

echo "正在启动 房语AI大学生工作台..."
echo "本机服务地址：http://127.0.0.1:8787/"
echo "按 Ctrl + C 停止服务。"

# 稍后打开浏览器（macOS 用 open，Linux 用 xdg-open）
( sleep 1
  if command -v open >/dev/null 2>&1; then open "http://127.0.0.1:8787/"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "http://127.0.0.1:8787/"
  fi
) &

node ai-proxy.js
