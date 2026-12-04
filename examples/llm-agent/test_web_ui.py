"""Non-billable browser server tests. No OpenAI responses are simulated."""
import http.client
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path


class WebUITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        env = dict(os.environ)
        env.pop("OPENAI_API_KEY", None)
        cls.proc = subprocess.Popen(
            [sys.executable, str(Path(__file__).with_name("web_ui.py")), "--port", "0"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env,
        )
        cls.addClassCleanup(cls.stop_server)
        cls.origin = cls.proc.stdout.readline().strip().split()[-1]
        cls.port = int(cls.origin.rsplit(":", 1)[1])

    @classmethod
    def stop_server(cls):
        cls.proc.terminate()
        cls.proc.communicate(timeout=10)

    def call(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn.request(method, path, body=body, headers=headers or {})
            response = conn.getresponse()
            return response.status, response.read(), dict(response.getheaders())
        finally:
            conn.close()

    def submit(self, **changes):
        payload = {"category": "summary", "instruction": "Summarize this.",
                   "evidence": ["Public documentation"], "consent": True, "specialist": False}
        payload.update(changes)
        return self.call("POST", "/api/run", json.dumps(payload),
                         {"Origin": self.origin, "X-Agent-UI": "1", "Content-Type": "application/json"})

    def test_assets_and_no_secret(self):
        code, html, headers = self.call("GET", "/")
        self.assertEqual(code, 200)
        self.assertIn(b"Agent Workbench", html)
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(self.call("GET", "/app.css")[0], 200)
        self.assertEqual(self.call("GET", "/app.js")[0], 200)
        self.assertEqual(self.call("GET", "/web_ui.py")[0], 404)
        self.assertEqual(json.loads(self.call("GET", "/api/status")[1]), {"key_configured": False})

    def test_live_request_reports_missing_key(self):
        code, result, _ = self.submit(specialist=True)
        self.assertEqual(code, 503)
        self.assertIn("OPENAI_API_KEY", json.loads(result)["error"])

    def test_consent_and_evidence(self):
        self.assertEqual(self.submit(consent=False)[0], 400)
        self.assertEqual(self.submit(specialist=True, evidence=[])[0], 400)

    def test_other_host_or_origin_rejected(self):
        self.assertEqual(self.call("GET", "/", headers={"Host": "example.org"})[0], 403)
        code, _, _ = self.call("POST", "/api/run", "{}",
                               {"Origin": "https://example.org", "X-Agent-UI": "1",
                                "Content-Type": "application/json"})
        self.assertEqual(code, 403)

    def test_duplicate_keys_are_rejected(self):
        code, _, _ = self.call("POST", "/api/run", '{"consent":true,"consent":false}',
                              {"Origin": self.origin, "X-Agent-UI": "1",
                               "Content-Type": "application/json"})
        self.assertEqual(code, 400)


if __name__ == "__main__":
    unittest.main()
