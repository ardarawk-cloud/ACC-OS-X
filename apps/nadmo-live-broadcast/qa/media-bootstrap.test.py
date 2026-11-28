#!/usr/bin/env python3
"""Security and repeatability smoke test for a local-only NADMO MediaMTX node."""
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile

source = Path(__file__).resolve().parent.parent / "infra/self-hosted/bootstrap.py"
assert source.exists()
with tempfile.TemporaryDirectory(prefix="nadmo-media-config-") as tmp:
    root = Path(tmp)
    shutil.copy2(source, root / "bootstrap.py")
    proc = subprocess.run(["python3", "bootstrap.py"], cwd=root, text=True, capture_output=True, check=True)
    config = root / "runtime/mediamtx.yml"
    credfile = root / "runtime/publisher.json"
    assert config.exists() and credfile.exists()
    for file in (config, credfile):
        assert stat.S_IMODE(file.stat().st_mode) == 0o600
    creds = json.loads(credfile.read_text())
    password = creds["password"]
    assert len(password) >= 40
    assert password in config.read_text()
    assert password not in proc.stdout and password not in proc.stderr
    assert "127.0.0.1" in creds["rtmp_publish_address"]
    s = config.read_text()
    assert "rtsp: false" in s and "webrtc: false" in s and "api: false" in s
    assert "overridePublisher: false" in s
    assert "path: demo" in s
    assert "user: any" in s and "action: read" in s
    assert "user: nadmo-publisher" in s and "action: publish" in s
    again = subprocess.run(["python3", "bootstrap.py"], cwd=root, text=True, capture_output=True)
    assert again.returncode != 0, "bootstrap must not overwrite existing credentials"
    assert json.loads(credfile.read_text()) == creds
print("PASS: no repo secrets, generated publisher credentials, local-only bind contract, permissions 0600, no overwrites")
