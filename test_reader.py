import io
import unittest
from email.message import Message
from unittest.mock import patch, MagicMock
from reader import Reader, HOST, URL


class RelayTest(unittest.TestCase):
    def setUp(self):
        self.handler = object.__new__(Reader)
        h = self.handler
        h.path = '/api/deepseek'
        h.headers = Message()
        for k, v in {'Host': HOST, 'Origin': 'http://' + HOST,
                     'Authorization': 'Bearer dummy', 'Content-Length': '2',
                     'Content-Type': 'application/json'}.items():
            h.headers[k] = v
        h.rfile = io.BytesIO(b'{}')
        h.respond = MagicMock()

    @patch('reader.build_opener')
    def test_post(self, opener):
        opener.return_value.open.return_value.__enter__.return_value.read.return_value = b'{}'
        self.handler.do_POST()
        req = opener.return_value.open.call_args.args[0]
        self.assertEqual(req.full_url, URL)
        self.assertEqual(req.headers['Authorization'], 'Bearer dummy')
        self.handler.respond.assert_called_with(200, b'{}')

    def test_invalid_origin(self):
        self.handler.headers.replace_header('Origin', 'https://example.org')
        self.handler.do_POST()
        self.handler.respond.assert_called_with(403)

    def test_missing_key(self):
        del self.handler.headers['Authorization']
        self.handler.do_POST()
        self.handler.respond.assert_called_with(401)

    @patch('reader.build_opener')
    def test_network_error(self, opener):
        opener.return_value.open.side_effect = OSError()
        self.handler.do_POST()
        self.handler.respond.assert_called_with(502)
