#!/usr/bin/env bash
# No Docker or paid cloud required. One synthetic FFmpeg publisher feeds TWO
# independent local HLS output directories behind separate HTTP server processes.
# CI-only transport test; not a permanent media origin and not an internet host test.
set -euo pipefail
for cmd in ffmpeg ffprobe python3 node curl; do
 command -v "$cmd" >/dev/null || { echo "Missing required tool: $cmd" >&2; exit 1; }
done

BASE="$(mktemp -d)"
PRIMARY_PID="" BACKUP_PID="" PUBLISHER_PID=""
cleanup() {
 for pid in "$PUBLISHER_PID" "$PRIMARY_PID" "$BACKUP_PID"; do
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
 done
 rm -rf "$BASE"
}
trap cleanup EXIT
mkdir -p "$BASE/primary/live" "$BASE/backup/live"

# Separate HTTP processes. Unlike two cloud servers, they share one local host.
python3 -m http.server 18888 --bind 127.0.0.1 --directory "$BASE/primary" >"$BASE/primary-http.log" 2>&1 &
PRIMARY_PID="$!"
python3 -m http.server 28888 --bind 127.0.0.1 --directory "$BASE/backup" >"$BASE/backup-http.log" 2>&1 &
BACKUP_PID="$!"

# A single live synthetic source multiplexes audio/video to both independent
# HLS outputs (not one shared directory). Keep publishing through the failover.
ffmpeg -hide_banner -loglevel error \
 -re -f lavfi -i "testsrc2=size=320x180:rate=12" \
 -re -f lavfi -i "sine=frequency=440:sample_rate=44100" \
 -t 100 -map 0:v -map 1:a \
 -c:v libx264 -preset ultrafast -tune zerolatency -g 24 \
 -pix_fmt yuv420p -b:v 250k -c:a aac -b:a 64k \
 -f tee "[f=hls:hls_time=2:hls_list_size=5:hls_flags=delete_segments:onfail=abort]$BASE/primary/live/index.m3u8|[f=hls:hls_time=2:hls_list_size=5:hls_flags=delete_segments:onfail=abort]$BASE/backup/live/index.m3u8" \
 >"$BASE/publisher.log" 2>&1 &
PUBLISHER_PID="$!"

ready=0
for i in $(seq 1 25); do
 if curl --noproxy '*' -fsSL --max-time 2 http://127.0.0.1:18888/live/index.m3u8 -o "$BASE/a.m3u8" 2>/dev/null \
  && curl --noproxy '*' -fsSL --max-time 2 http://127.0.0.1:28888/live/index.m3u8 -o "$BASE/b.m3u8" 2>/dev/null \
  && grep -q '#EXTINF:' "$BASE/a.m3u8" && grep -q '#EXTINF:' "$BASE/b.m3u8"; then ready=1; break; fi
 if ! kill -0 "$PUBLISHER_PID" 2>/dev/null; then echo "Publisher failed"; cat "$BASE/publisher.log"; exit 1; fi
 sleep 1
done
if [[ "$ready" != 1 ]]; then echo "HLS origins never became ready"; cat "$BASE/publisher.log"; exit 1; fi

python3 apps/nadmo-live-broadcast/qa/verify_hls.py http://127.0.0.1:18888/live/index.m3u8
python3 apps/nadmo-live-broadcast/qa/verify_hls.py http://127.0.0.1:28888/live/index.m3u8

# Run the ACTUAL BroadcastHub alarm/route code against both live local origins,
# stop only the primary HTTP server from this test, assert BACKUP was selected.
NADMO_MEDIA_TEST_MODE=native NADMO_PRIMARY_SERVER_PID="$PRIMARY_PID" node apps/nadmo-live-broadcast/qa/real-origin-router.test.mjs

kill -0 "$PUBLISHER_PID"
kill -0 "$BACKUP_PID"
python3 apps/nadmo-live-broadcast/qa/verify_hls.py http://127.0.0.1:28888/live/index.m3u8
echo "PASS: one synthetic FFmpeg publish, two live HLS outputs, real BroadcastHub failover after primary HTTP server stopped, backup media remains playable (LOCAL TEST)"
