"""Local browser preview; standard library only. No Git or Vercel actions."""
import argparse
import hashlib
import json
import subprocess
import sys
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOST = "127.0.0.1"
PORTS = range(8000, 8011)
IDENTITY = hashlib.sha256(str(ROOT).encode()).hexdigest()
HEALTH = "/__scbarcodezy_local_preview__"


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path == HEALTH:
            data = json.dumps({"project": "SCBarcodezy", "root": IDENTITY}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def send_head(self):
        # Do not serve dotfiles, .git or files outside this working copy.
        target = Path(self.translate_path(self.path)).resolve()
        try:
            relative = target.relative_to(ROOT)
        except ValueError:
            self.send_error(403)
            return None
        if any(part.startswith(".") for part in relative.parts):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(403, "Directory listing disabled")
        return None


def existing(port):
    try:
        with urllib.request.urlopen(f"http://{HOST}:{port}{HEALTH}", timeout=.35) as response:
            return json.loads(response.read(4096)) == {"project": "SCBarcodezy", "root": IDENTITY}
    except (OSError, ValueError):
        return False


def open_browser(url):
    if sys.platform == "darwin":
        try:
            if subprocess.run(["open", "-a", "Google Chrome", url], check=False).returncode == 0:
                return
            if subprocess.run(["open", url], check=False).returncode == 0:
                return
        except OSError:
            pass
    webbrowser.open(url)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true", help="Test without launching a browser")
    args = parser.parse_args()
    if not (ROOT / "index.html").is_file():
        print("index.html not found. Keep the launcher inside the repository.", file=sys.stderr)
        return 1
    handler = partial(Handler, directory=str(ROOT))
    server = None
    # Prefer an already-running instance of this exact working copy.
    for port in PORTS:
        if existing(port):
            url = f"http://{HOST}:{port}/index.html"
            print("SC Barcodezy is already running:", url, flush=True)
            if not args.no_browser:
                open_browser(url)
            return 0
    for port in PORTS:
        try:
            server = ThreadingHTTPServer((HOST, port), handler)
            break
        except OSError:
            continue
    if server is None:
        print("Local ports 8000-8010 unavailable. Close an unused local server.", file=sys.stderr)
        return 1
    url = f"http://{HOST}:{port}/index.html"
    print("\nSC Barcodezy - Local Preview\n" + url, flush=True)
    print("Keep this Terminal open. Press Control+C to stop.\nPull via GitHub Desktop, then refresh Chrome.", flush=True)
    try:
        if not args.no_browser:
            open_browser(url)
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nLocal Preview stopped.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
