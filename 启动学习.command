#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "未检测到 Node.js，先用浏览器打开离线页面。文档导入与本地服务需要安装 Node.js 22 或更新版本。"
  open index.html
  exit
fi
exec node server.js --open
