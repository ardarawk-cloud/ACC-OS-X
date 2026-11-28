#!/usr/bin/env python3
"""Generate an isolated, loopback-only MediaMTX proof-of-concept node.

No external service, production Worker, domain or billable resource is changed.
"""
from pathlib import Path
import json
import os
import secrets
import sys

HERE = Path(__file__).resolve().parent
RUNTIME = HERE / "runtime"
CONFIG = RUNTIME / "mediamtx.yml"
CREDS = RUNTIME / "publisher.json"
if CONFIG.exists() or CREDS.exists():
    print("Refusing to overwrite existing media credentials/config.", file=sys.stderr)
    sys.exit(1)
RUNTIME.mkdir(mode=0o700, exist_ok=True)
os.chmod(RUNTIME, 0o700)
password = secrets.token_urlsafe(36)
# token_urlsafe generates ASCII chars which need no special YAML quoting.
config = f"""# Generated locally. Never expose to public internet without TLS/security review.
logLevel: info
rtsp: false
rtmp: true
rtmpEncryption: "no"
rtmpAddress: :1935
hls: true
hlsAddress: :8888
hlsVariant: mpegts
hlsAlwaysRemux: true
hlsSegmentCount: 6
hlsAllowOrigins:
  - "https://nadmo-live-broadcast-stage.ardarawk.workers.dev"
webrtc: false
srt: false
api: false
metrics: false
authMethod: internal
authInternalUsers:
  - user: any
    ips: []
    permissions:
      - action: read
        path: demo
  - user: nadmo-publisher
    pass: "{password}"
    ips: []
    permissions:
      - action: publish
        path: demo
paths:
  demo:
    source: publisher
    overridePublisher: false
"""
for path, data in ((CONFIG, config), (CREDS, json.dumps({
    "username": "nadmo-publisher",
    "password": password,
    "rtmp_publish_address": "rtmp://127.0.0.1:1935/demo",
    "hls_playback_address": "http://127.0.0.1:8888/demo/index.m3u8",
}, indent=2) + "\n")):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(data)
print("Local-only media node configuration created.")
print("Credentials: infra/self-hosted/runtime/publisher.json (private; not printed)")
print("Next: docker compose -f compose.yaml up -d")
