"""Safety guard tests; no browser, network, or real fixture credentials."""
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('capture_suite', Path(__file__).with_name('browser-capture.integration.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class LiveGuards(unittest.TestCase):
    def test_loopback_https(self):
        self.assertEqual(m.origin('https://127.0.0.1:3000/'), 'https://127.0.0.1:3000')
        self.assertEqual(m.origin('https://localhost:3000'), 'https://localhost:3000')
    def test_refuses_nonlocal_and_insecure(self):
        for url in ('https://example.com', 'http://localhost:3000', 'https://localhost.example.com', 'https://localhost@other.example', 'https://127.0.0.1/?x=1', 'https://localhost/#secret', 'https://localhost/private'):
            with self.subTest(url=url), self.assertRaises(ValueError): m.origin(url)
    def test_same_device_http_loopback_only(self):
        self.assertEqual(m.origin('http://localhost:3000', same_device=True), 'http://localhost:3000')
        for url in ('http://192.168.1.10:3000', 'https://tabibi.test', 'https://example.com'):
            with self.subTest(url=url), self.assertRaises(ValueError): m.origin(url, same_device=True)
    def test_qr_local_alias_only(self):
        self.assertEqual(m.origin('https://tabibi.test:3000', qr=True), 'https://tabibi.test:3000')
        for url in ('http://tabibi.test:3000', 'https://localhost:3000', 'https://tabibi.test.example.com'):
            with self.subTest(url=url), self.assertRaises(ValueError): m.origin(url, qr=True)
    def test_state_missing(self):
        with patch.dict(os.environ, {'FIXTURE_STATE': ''}):
            with self.assertRaises(ValueError): m.local_state('FIXTURE_STATE')
    def test_state_outside_project(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory)/'state.json'; p.write_text('{}')
            with patch.dict(os.environ, {'FIXTURE_STATE': str(p)}):
                self.assertEqual(m.local_state('FIXTURE_STATE'), str(p.resolve()))
    def test_state_inside_project_refused(self):
        with patch.dict(os.environ, {'FIXTURE_STATE': str(Path(__file__).resolve())}):
            with self.assertRaises(ValueError): m.local_state('FIXTURE_STATE')

if __name__ == '__main__': unittest.main(verbosity=2)
