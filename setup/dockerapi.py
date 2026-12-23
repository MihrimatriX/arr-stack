"""The few Docker API calls that watchdog.py and control.py need, without extra packages."""
import json, socket
from http.client import HTTPConnection


class Docker(HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(self.timeout)
        self.sock.connect("/var/run/docker.sock")


def raw(method, path, body=None, timeout=60):
    """Returns (HTTP status, response body)."""
    conn = Docker("localhost", timeout=timeout)
    try:
        conn.request(method, path, json.dumps(body) if body is not None else None, {"Content-Type": "application/json"})
        r = conn.getresponse()
        return r.status, r.read()
    finally:
        conn.close()


def docker(method, path):
    data = raw(method, path)[1]
    return json.loads(data) if data[:1] in (b"{", b"[") else None
