"""Loopback-only interface for the real OpenAI workflow. Do not expose publicly."""

import argparse
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

WEB = Path(__file__).with_name("web")
ASSETS = {
    "/": ("index.html", "text/html"),
    "/app.css": ("app.css", "text/css"),
    "/app.js": ("app.js", "text/javascript"),
}
MAX_BODY = 192_000
RUN = Lock()
POLICY = ("default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; "
          "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")


def key_configured():
    return bool(os.environ.get("OPENAI_API_KEY", "").strip())


def distinct_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON key.")
        result[key] = value
    return result


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *_):
        # Never log submitted content or the operator's query string.
        return

    @property
    def host(self):
        return f"127.0.0.1:{self.server.server_port}"

    def respond(self, code, payload, kind="application/json"):
        if isinstance(payload, dict):
            payload = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", f"{kind}; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", POLICY)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        try:
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def allowed_host(self):
        if self.headers.get_all("Host") != [self.host]:
            self.respond(403, {"error": "Use the loopback address printed by the server."})
            return False
        return True

    def do_GET(self):
        if not self.allowed_host():
            return
        if self.path == "/api/status":
            self.respond(200, {"key_configured": key_configured()})
        elif self.path in ASSETS:
            filename, kind = ASSETS[self.path]
            self.respond(200, (WEB / filename).read_bytes(), kind)
        else:
            self.respond(404, {"error": "Not found."})

    def do_POST(self):
        if not self.allowed_host():
            return
        if self.path != "/api/run":
            self.respond(404, {"error": "Not found."})
            return
        if (self.headers.get_all("Origin") != [f"http://{self.host}"]
                or self.headers.get_all("X-Agent-UI") != ["1"]
                or self.headers.get_content_type() != "application/json"):
            self.respond(403, {"error": "Submit from the local agent page."})
            return
        lengths = self.headers.get_all("Content-Length") or []
        if (self.headers.get("Transfer-Encoding") is not None or len(lengths) != 1
                or not lengths[0].isascii() or not lengths[0].isdigit() or len(lengths[0]) > 6):
            self.respond(400, {"error": "Invalid request length."})
            return
        size = int(lengths[0])
        if size < 1 or size > MAX_BODY:
            self.respond(413, {"error": "Task exceeds the request limit."})
            return
        try:
            data = self.rfile.read(size)
            if len(data) != size:
                raise ValueError("Incomplete body.")
            payload = json.loads(data.decode("utf-8"), object_pairs_hook=distinct_keys)
        except (ValueError, RecursionError, TimeoutError):
            self.respond(400, {"error": "Invalid JSON request."})
            return
        if (type(payload) is not dict
                or set(payload) != {"category", "instruction", "evidence", "consent", "specialist"}
                or payload["consent"] is not True or type(payload["specialist"]) is not bool
                or type(payload["category"]) is not str or type(payload["instruction"]) is not str
                or type(payload["evidence"]) is not list):
            self.respond(400, {"error": "A task and explicit approval to send it to OpenAI are required."})
            return
        if payload["specialist"] and not payload["evidence"]:
            self.respond(400, {"error": "Add at least one excerpt for the evidence specialist."})
            return
        if not key_configured():
            self.respond(503, {"error": "Set OPENAI_API_KEY in the server's environment, then restart it."})
            return
        if not RUN.acquire(blocking=False):
            self.respond(429, {"error": "A run is already in progress. Try again after it finishes."})
            return
        try:
            try:
                from agent_cli import configure, open_client
                from executor import AgentError, Task
            except ImportError:
                self.respond(503, {"error": "Install this example's requirements.txt and restart the server."})
                return
            try:
                task = Task(payload["category"], payload["instruction"], tuple(payload["evidence"]))
            except AgentError as error:
                self.respond(400, {"error": str(error)})
                return
            try:
                # The web UI intentionally does not write memory, evolve strategies or allow tools.
                with open_client() as client:
                    result = configure(client, evidence_specialist=payload["specialist"]).run(task)
            except AgentError as error:
                self.respond(502, {"error": str(error)})
                return
            except Exception:
                self.respond(502, {"error": "The OpenAI workflow could not complete. Check local setup and try again."})
                return
            self.respond(200, result)
        finally:
            RUN.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    options = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", options.port), Handler) as server:
        print(f"Agent Workbench: http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
