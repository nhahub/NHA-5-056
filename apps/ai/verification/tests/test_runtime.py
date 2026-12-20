import os
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch
from fastapi.testclient import TestClient
from main import app
from runtime import inference_deadline, run_inference


class RuntimeTest(unittest.TestCase):
    def test_deadline_validation(self):
        for raw, value in [('0', 0), ('180', 180), ('210', 210)]:
            with patch.dict(os.environ, {'AI_INFERENCE_DEADLINE_SECONDS': raw}):
                self.assertEqual(inference_deadline(), value)
        for raw in ['-1', '29', '211', 'invalid']:
            with patch.dict(os.environ, {'AI_INFERENCE_DEADLINE_SECONDS': raw}):
                with self.assertRaises(RuntimeError):
                    inference_deadline()

    def test_watchdog_armed_and_cancelled_even_on_error(self):
        with patch.dict(os.environ, {'AI_INFERENCE_DEADLINE_SECONDS': '180'}), patch('runtime.threading.Timer') as timer:
            self.assertEqual(run_inference(lambda p: p, 42), 42)
            self.assertEqual(timer.call_args.args[0], 180)
            timer.return_value.start.assert_called_once()
            timer.return_value.cancel.assert_called_once()
            timer.reset_mock()
            with self.assertRaises(ValueError):
                run_inference(lambda p: int(p), 'invalid')
            timer.return_value.cancel.assert_called_once()
            with patch('runtime.os._exit') as exit_process:
                timer.call_args.args[1]()
                exit_process.assert_called_once_with(70)

    def test_busy_signal_and_recovery(self):
        started, release = threading.Event(), threading.Event()
        def slow(_):
            started.set()
            if not release.wait(5):
                raise RuntimeError('test deadline')
            return {'synthetic': True}
        env = {'VERIFICATION_AI_SECRET': 'a'*40, 'AI_INFERENCE_DEADLINE_SECONDS': '0'}
        headers = {'Authorization': 'Bearer '+'a'*40}
        payload = {'front':'x','selfie':'x','fullName':'Synthetic','birthDate':''}
        with patch.dict(os.environ, env), patch('main.analyze', slow), TestClient(app) as client, ThreadPoolExecutor(max_workers=1) as pool:
            first = pool.submit(client.post, '/v1/identity', headers=headers, json=payload)
            try:
                self.assertTrue(started.wait(3))
                self.assertTrue(client.get('/health').json()['busy'])
                busy = client.post('/v1/identity', headers=headers, json=payload)
                self.assertEqual(busy.status_code, 503)
                self.assertEqual(busy.headers['x-verification-capacity'], 'busy')
                self.assertEqual(busy.headers['retry-after'], '30')
            finally:
                release.set()
            self.assertEqual(first.result(timeout=5).status_code, 200)
            self.assertFalse(client.get('/health').json()['busy'])
            self.assertEqual(client.post('/v1/identity', headers=headers, json=payload).status_code, 200)
