"""页间文献阅读器。本地静态服务与仅限 DeepSeek 的同源转发。"""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPRedirectHandler

HOST = '127.0.0.1:8764'
URL = 'https://api.deepseek.com/chat/completions'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Reader(SimpleHTTPRequestHandler):
    def respond(self, status, payload=b'', mime='application/json'):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.headers.get('Host') != HOST:
            return self.respond(403)
        if self.path == '/api/ready':
            return self.respond(200, b'yejian-v1', 'text/plain')
        super().do_GET()

    def do_POST(self):
        # Never accept a destination URL from a browser.
        if (self.path != '/api/deepseek' or self.headers.get('Host') != HOST
                or self.headers.get('Origin') != 'http://' + HOST
                or self.headers.get_content_type() != 'application/json'):
            return self.respond(403)
        auth = self.headers.get('Authorization', '')
        if not auth.startswith('Bearer ') or not auth[7:].strip():
            return self.respond(401)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 256000:
                return self.respond(413)
            data = self.rfile.read(length)
            if not isinstance(json.loads(data), dict):
                return self.respond(400)
        except ValueError:
            return self.respond(400)
        req = Request(URL, data=data, headers={'Authorization': auth,
                                              'Content-Type': 'application/json'})
        try:
            with build_opener(NoRedirect).open(req, timeout=85) as upstream:
                payload = upstream.read()
        except HTTPError as error:
            return self.respond(error.code if error.code >= 400 else 502)
        except OSError:
            return self.respond(502)
        self.respond(200, payload)


if __name__ == '__main__':
    handler = partial(Reader, directory=str(Path(__file__).resolve().parent / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 8764), handler) as server:
        print('页间文献阅读器  http://' + HOST + '  按 Ctrl+C 停止')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
