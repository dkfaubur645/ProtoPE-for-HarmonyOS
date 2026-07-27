#!/usr/bin/env bash
# ProtoPE 三平台打包：Windows x64、macOS Intel (x64)、macOS Apple Silicon (arm64)
# 用法：在项目根目录执行 ./dist.sh  或  npm run dist

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

node scripts/sync-version.mjs

VERSION="$(node -p "require('./package.json').version")"
export CSC_IDENTITY_AUTO_DISCOVERY=false

WIN_OUT="/tmp/protope-eb-out-win"
MAC_INTEL_OUT="/tmp/protope-eb-out-mac-intel"
MAC_ARM_OUT="/tmp/protope-eb-out-mac-arm"

WIN_INSTALLER="ProtoPE Setup ${VERSION}.exe"
MAC_INTEL_DMG="ProtoPE-${VERSION}.dmg"
MAC_ARM_DMG="ProtoPE-${VERSION}-arm64.dmg"
MAC_VOLUME="/Volumes/ProtoPE ${VERSION}"

cleanup_macos_dmg_volume() {
  if [[ -d "$MAC_VOLUME" ]]; then
    echo "==> 清理残留 macOS DMG 挂载卷: $MAC_VOLUME"
    hdiutil detach "$MAC_VOLUME" -quiet || diskutil unmount force "$MAC_VOLUME" >/dev/null 2>&1 || true
  fi
}

run_electron_builder() {
  local label="$1"
  shift
  echo "==> $label"
  "$@"
}

run_macos_builder_with_retry() {
  local label="$1"
  local out_dir="$2"
  local arch_arg="$3"

  echo "==> $label"
  rm -rf "$out_dir"
  cleanup_macos_dmg_volume

  if npx electron-builder --mac "$arch_arg" -c.directories.output="$out_dir"; then
    cleanup_macos_dmg_volume
    return 0
  fi

  echo "==> $label 首次失败，清理临时挂载卷后重试一次"
  cleanup_macos_dmg_volume
  rm -rf "$out_dir"
  npx electron-builder --mac "$arch_arg" -c.directories.output="$out_dir"
  cleanup_macos_dmg_volume
}

echo "==> ProtoPE 打包 v${VERSION}"
echo "==> 编译应用"
npm run build

rm -rf "$WIN_OUT"
run_electron_builder "Windows x64" npx electron-builder --win --x64 -c.directories.output="$WIN_OUT"

run_macos_builder_with_retry "macOS Intel (x64)" "$MAC_INTEL_OUT" "dmg:x64"

run_macos_builder_with_retry "macOS Apple Silicon (arm64)" "$MAC_ARM_OUT" "dmg:arm64"

echo "==> 复制安装包到项目根目录"
cp "$WIN_OUT/$WIN_INSTALLER" "$ROOT_DIR/"
cp "$MAC_INTEL_OUT/$MAC_INTEL_DMG" "$ROOT_DIR/"
cp "$MAC_ARM_OUT/$MAC_ARM_DMG" "$ROOT_DIR/"

echo ""
echo "打包完成，安装包："
echo "  Windows x64:        $ROOT_DIR/$WIN_INSTALLER"
echo "  macOS Intel:        $ROOT_DIR/$MAC_INTEL_DMG"
echo "  macOS Apple Silicon: $ROOT_DIR/$MAC_ARM_DMG"
