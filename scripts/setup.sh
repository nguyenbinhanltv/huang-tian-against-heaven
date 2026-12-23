#!/usr/bin/env bash
# Idempotent environment check/installer. Every action is appended to docs/setup-log.txt.
# Usage: pnpm run setup [--check]   (--check only reports, installs nothing)
set -uo pipefail
cd "$(dirname "$0")/.."
LOG=docs/setup-log.txt; mkdir -p docs
CHECK=0; [[ "${1:-}" == "--check" ]] && CHECK=1
FAIL=0
log(){ printf '%s  %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$LOG"; }
have(){ command -v "$1" >/dev/null 2>&1; }

blender_bin(){
  if [[ -n "${BLENDER_BIN:-}" && -x "${BLENDER_BIN}" ]]; then echo "$BLENDER_BIN"
  elif have blender; then command -v blender
  elif [[ -x /Applications/Blender.app/Contents/MacOS/Blender ]]; then echo /Applications/Blender.app/Contents/MacOS/Blender
  fi
}
install(){ # install <label> <brew args...>
  local label=$1; shift
  if (( CHECK )); then log "MISSING  $label (check only, not installed)"; FAIL=1; return; fi
  if ! have brew; then log "BLOCKED  $label: Homebrew not found, install it manually"; FAIL=1; return; fi
  log "INSTALL  $label: brew install $*"
  if HOMEBREW_NO_AUTO_UPDATE=1 brew install "$@" >>"$LOG" 2>&1; then log "DONE     $label"; else log "FAILED   $label (see log above)"; FAIL=1; fi
}

log "=== setup start (check=$CHECK) ==="
if have node; then log "OK       node $(node -v)"; else install node node; fi
if have pnpm; then log "OK       pnpm $(pnpm -v)"; else install pnpm pnpm; fi
if have ffmpeg && have ffprobe; then log "OK       ffmpeg $(ffmpeg -version | awk 'NR==1{print $3}')"; else install ffmpeg ffmpeg; fi
if [[ -n "$(blender_bin)" ]]; then log "OK       $("$(blender_bin)" --version | head -1) at $(blender_bin)"; else install blender --cask blender; fi

if [[ -d node_modules/three ]]; then log "OK       node_modules present"
elif (( CHECK )); then log "MISSING  node_modules (run pnpm install)"; FAIL=1
else log "INSTALL  pnpm install"; pnpm install >>"$LOG" 2>&1 && log "DONE     node_modules" || { log "FAILED   pnpm install"; FAIL=1; }; fi

if pnpm exec gltf-transform --version >/dev/null 2>&1; then log "OK       gltf-transform $(pnpm exec gltf-transform --version)"; else log "MISSING  gltf-transform (dev dependency)"; FAIL=1; fi

if node -e "const{chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)" 2>/dev/null; then log "OK       Playwright Chromium"
elif (( CHECK )); then log "MISSING  Playwright Chromium"; FAIL=1
else log "INSTALL  Playwright Chromium"; pnpm exec playwright install chromium >>"$LOG" 2>&1 && log "DONE     Playwright Chromium" || { log "FAILED   Playwright Chromium"; FAIL=1; }; fi

if have docker; then
  if docker info >/dev/null 2>&1; then log "OK       docker daemon running"; else log "WARN     docker installed but daemon not running (only needed for scripts/deploy.sh)"; fi
else log "WARN     docker missing (only needed for scripts/deploy.sh)"; fi
log "=== setup end (fail=$FAIL) ==="
exit $FAIL
