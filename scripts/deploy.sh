#!/usr/bin/env bash
# Build, start, health-check and, if needed, roll back the web container.
#   scripts/deploy.sh                build and deploy on this machine's Docker
#   scripts/deploy.sh --rollback     return to the previously deployed image
#   scripts/deploy.sh --build-only   build the image and stop
# Settings: PORT=8080  NAME=against-heaven  VERSION=<tag>  DOCKER_HOST=ssh://user@host (deploy to a remote Docker)
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${NAME:-against-heaven}; PORT=${PORT:-8080}; IMAGE=$NAME; MODE=${1:-deploy}
VERSION=${VERSION:-$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}
# Compare content, not image IDs: every build adds a fresh attestation, which changes the ID of an identical image.
id_of() { docker image inspect -f '{{json .RootFS.Layers}} {{json .Config}}' "$1" 2>/dev/null || true; }
say() { printf '%s  %s\n' "$(date +%H:%M:%S)" "$*"; }
die() { say "ERROR: $*"; exit 1; }
case $MODE in deploy|--rollback|--build-only) ;; *) die "Unknown option $MODE. Use --rollback or --build-only." ;; esac
command -v docker >/dev/null || die "Docker is not installed."
docker info >/dev/null 2>&1 || die "The Docker daemon is not reachable. Start Docker, or set DOCKER_HOST."

run() { docker run -d --name "$1" --platform linux/amd64 --restart unless-stopped --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p "$2" "$3" >/dev/null; }
healthy() { # container name: wait up to 40 s for Docker's own health check
  for _ in $(seq 1 40); do case $(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null || echo gone) in healthy) return 0 ;; unhealthy|gone) return 1 ;; esac; sleep 1; done; return 1
}
serves() { # container name: the page, the manifest and one model must really be served
  docker exec "$1" sh -c 'wget -qO- http://127.0.0.1:8080/ | grep -q "id=\"root\"" && wget -qO- http://127.0.0.1:8080/assets/manifest.json | grep -q hero && wget -qO /dev/null "http://127.0.0.1:8080/$(wget -qO- http://127.0.0.1:8080/assets/manifest.json | grep -o "assets/hero-[0-9a-f]*.bin" | head -1)"'
}
swap() { # image: replace the live container, keeping the old one until the new one is proven
  local old=""; if docker inspect "$NAME" >/dev/null 2>&1; then old="$NAME-old"; docker rm -f "$old" >/dev/null 2>&1 || true; docker stop -t 5 "$NAME" >/dev/null; docker rename "$NAME" "$old"; fi
  if run "$NAME" "$PORT:8080" "$1" && healthy "$NAME" && serves "$NAME"; then [ -z "$old" ] || docker rm "$old" >/dev/null; return 0; fi
  say "The new container failed its checks. Last log lines:"; docker logs --tail 20 "$NAME" 2>&1 || true; docker rm -f "$NAME" >/dev/null 2>&1 || true
  if [ -n "$old" ]; then docker rename "$old" "$NAME"; docker start "$NAME" >/dev/null; healthy "$NAME" && say "Restored the previous container." || say "The previous container was restarted but is not healthy."; fi; return 1
}

if [ "$MODE" = --rollback ]; then
  docker image inspect "$IMAGE:previous" >/dev/null 2>&1 || die "There is no $IMAGE:previous image to return to."
  [ "$(id_of "$IMAGE:previous")" != "$(id_of "$IMAGE:live")" ] || die "The previous image is already live. There is nothing older to return to."
  say "Rolling back to $IMAGE:previous"; swap "$IMAGE:previous" || die "Rollback failed."
  docker tag "$IMAGE:live" "$IMAGE:rolled-back"; docker tag "$IMAGE:previous" "$IMAGE:live"; say "Rolled back. The replaced image is kept as $IMAGE:rolled-back."; exit 0
fi

say "Building $IMAGE:$VERSION for linux/amd64"
docker build --platform linux/amd64 --build-arg "VERSION=$VERSION" -t "$IMAGE:$VERSION" .
[ "$MODE" = --build-only ] && { say "Built $IMAGE:$VERSION"; exit 0; }

# Prove the image on a private port before touching the live container.
probe="$NAME-probe"; docker rm -f "$probe" >/dev/null 2>&1 || true; trap 'docker rm -f "$probe" >/dev/null 2>&1 || true' EXIT
run "$probe" 127.0.0.1::8080 "$IMAGE:$VERSION"; healthy "$probe" && serves "$probe" || { docker logs --tail 20 "$probe" 2>&1; die "The new image failed its checks. The live container was not touched."; }
docker rm -f "$probe" >/dev/null; say "Image checks passed"
swap "$IMAGE:$VERSION" || die "Deploy failed."
# Redeploying the same image must not erase the version to roll back to.
if [ -n "$(id_of "$IMAGE:live")" ] && [ "$(id_of "$IMAGE:live")" != "$(id_of "$IMAGE:$VERSION")" ]; then docker tag "$IMAGE:live" "$IMAGE:previous"; fi; docker tag "$IMAGE:$VERSION" "$IMAGE:live"
say "Live: $IMAGE:$VERSION on port $PORT. To undo: scripts/deploy.sh --rollback"
