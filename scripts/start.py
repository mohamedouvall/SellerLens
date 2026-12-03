"""Install missing dependencies, build the local UI, and run SellerLens."""

import os
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time
import venv
import webbrowser
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
URL = "http://127.0.0.1:8000"
local_http = build_opener(ProxyHandler({}))


def ready():
    try:
        with local_http.open(URL + "/api/v1/health", timeout=1) as response:
            if json.load(response).get("status") != "ok":
                return False
        with local_http.open(URL, timeout=1) as response:
            return b"<title>SellerLens" in response.read(8192)
    except (URLError, OSError, ValueError, AttributeError):
        return False


def show_dashboard():
    print("SellerLens is ready at " + URL, flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open(URL)


def run(args, cwd=ROOT):
    subprocess.run([str(a) for a in args], cwd=cwd, check=True)


def main():
    if ready():
        show_dashboard()
        return
    if sys.version_info < (3, 10):
        raise SystemExit("Install Python 3.10 or newer.")
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit(
            "Install Node.js 22 LTS or newer, then run this command again."
        )
    env = ROOT / ".venv"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        venv.EnvBuilder(with_pip=True).create(env)
    requirements = ROOT / "backend/requirements.txt"
    stamp = env / ".sellerlens-requirements"
    if not stamp.exists() or stamp.read_bytes() != requirements.read_bytes():
        run([python, "-m", "pip", "install", "-r", requirements])
        stamp.write_bytes(requirements.read_bytes())
    frontend = ROOT / "frontend"
    lock = frontend / "package-lock.json"
    stamp = frontend / "node_modules/.sellerlens-lock"
    if not stamp.exists() or stamp.read_bytes() != lock.read_bytes():
        run([npm, "ci"], frontend)
        stamp.write_bytes(lock.read_bytes())
    run([npm, "run", "build"], frontend)
    print("Starting SellerLens. Keep this window open while using the app.", flush=True)
    server = subprocess.Popen(
        [
            str(python),
            "-m",
            "uvicorn",
            "app.main:app",
            "--app-dir",
            "backend",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
        ],
        cwd=ROOT,
    )
    try:
        for _ in range(120):
            if server.poll() is not None:
                raise SystemExit(
                    "SellerLens stopped during startup. See the server message above."
                )
            if ready():
                show_dashboard()
                break
            time.sleep(0.25)
        else:
            raise SystemExit(
                "SellerLens did not respond on port 8000. See the server messages above."
            )
        sys.exit(server.wait())
    except KeyboardInterrupt:
        pass
    finally:
        if server.poll() is None:
            server.terminate()
            server.wait()


if __name__ == "__main__":
    main()
