"""Run browser tests against a disposable, in-process localhost server."""

import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time

import uvicorn

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))

with tempfile.TemporaryDirectory() as tmp, socket.socket() as listener:
    os.environ["SELLERLENS_DB"] = str(Path(tmp) / "test.sqlite3")
    from app.main import app
    from app.db import engine

    listener.bind(("127.0.0.1", 0))
    listener.listen(128)
    port = listener.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
    thread = threading.Thread(
        target=server.run, kwargs={"sockets": [listener]}, daemon=True
    )
    thread.start()
    try:
        for _ in range(200):
            if server.started:
                break
            if not thread.is_alive():
                raise RuntimeError("The test server stopped before startup.")
            time.sleep(0.05)
        if not server.started:
            raise RuntimeError("The test server did not start.")
        result = subprocess.run(
            [
                sys.argv[1],
                "node_modules/@playwright/test/cli.js",
                "test",
                *sys.argv[2:],
            ],
            cwd=root / "frontend",
            env={**os.environ, "SELLERLENS_TEST_PORT": str(port)},
        )
    finally:
        server.should_exit = True
        thread.join(10)
        engine.dispose()
sys.exit(result.returncode)
