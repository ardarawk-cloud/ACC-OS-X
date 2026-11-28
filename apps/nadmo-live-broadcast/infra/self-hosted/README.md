# NADMO LIVE — Media Origin Bootstrap (Local Only)

This is a real MediaMTX origin package to test an OBS/FFmpeg RTMP publisher and HLS viewer **on the same machine**. It does not alter NADMO LIVE production and does not create or start a paid server. It is not the final one-click Android GO LIVE integration.

## Prerequisites

Docker + Compose plugin, Python 3, optional FFmpeg. Use Ubuntu/WSL2 or a local Linux test machine. MediaMTX version is pinned to `bluenviron/mediamtx:1.21.3` to match staging transport tests.

## Quick start

From this directory:

```bash
python3 bootstrap.py
docker compose up -d
docker compose ps
```

The bootstrap makes a random publisher password, stores it only in `runtime/mediamtx.yml` and `runtime/publisher.json` (private permissions), and refuses to overwrite existing credentials. Do not paste publisher credentials into chat, commit them to GitHub or embed them into a public app.

To send a synthetic stream from this machine, load your password locally and use this example. The URL is loopback-only; *not* a production publish URL:

```bash
python3 - <<'PY'
import json, pathlib, subprocess
p=json.loads(pathlib.Path("runtime/publisher.json").read_text())
subprocess.run(["ffmpeg","-hide_banner","-re","-f","lavfi","-i","testsrc2=size=320x180:rate=12","-re","-f","lavfi","-i","sine=frequency=440:sample_rate=44100","-t","30","-map","0:v","-map","1:a","-c:v","libx264","-preset","ultrafast","-c:a","aac","-f","flv",p["rtmp_publish_address"]+"?user="+p["username"]+"&pass="+p["password"]],check=True)
PY
```

While publishing, open `http://127.0.0.1:8888/demo/index.m3u8` in an HLS-capable player. To stop, use `docker compose down`. A loopback URL cannot be reached directly by Android devices outside the local machine.

## Security and actual rollout

- The Compose file binds RTMP and HLS **only to 127.0.0.1**. Never change those bindings to `0.0.0.0` without reviewing firewall, TLS, DDoS protection, publish authentication, stream authorization, privacy, abuse controls and costs.
- RTMP is not encrypted in this local test. Never transport its password over public networks. For public ingest, design authenticated RTMPS/SRT or WHIP with scoped, expiring publisher credentials, plus HTTPS HLS behind an appropriate trusted reverse proxy.
- This example restricts publishing to path `demo`, allows anonymous reads only of `demo`, disables administrative APIs, and doesn't activate WebRTC or internet-facing endpoints.
- For a true origin A/B pair, deploy on **two independent physical/network failure domains** with separate secrets and real dual publishing/relay. Two containers on one host are not independent media redundancy.
- Do not set `ALLOWED_ORIGIN_HOSTS` or configure public routing until HTTPS HLS endpoints actually deliver media, pass the end-to-end mobile test, have rollback, and received an explicit capacity-cost approval.
- Host-to-origin Android WHIP/RTMP bridge, bandwidth budgeting, authenticated viewer tickets, 50/100-person load testing and automated failover across different hosts are not completed by this package.

Official configuration/auth references:
https://mediamtx.org/docs/references/configuration-file
https://mediamtx.org/docs/features/authentication
