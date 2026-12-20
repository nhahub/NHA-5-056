"""Bound native inference in a dedicated, supervised process, not an HTTP timeout.

Threads cannot safely cancel TensorFlow/Paddle/native work. When explicitly enabled,
exit the isolated process on a stuck inference; its supervisor must restart it.
"""
import os
import threading


def inference_deadline():
    raw = os.getenv('AI_INFERENCE_DEADLINE_SECONDS', '0')
    try:
        value = int(raw)
    except ValueError:
        raise RuntimeError('Invalid inference deadline') from None
    if value != 0 and not 30 <= value <= 210:
        raise RuntimeError('Invalid inference deadline')
    return value


def run_inference(function, payload):
    seconds = inference_deadline()
    if not seconds:
        return function(payload)
    # No payload, exception details or file paths in the watchdog output.
    def expire():
        os._exit(70)
    timer = threading.Timer(seconds, expire)
    timer.daemon = True
    timer.start()
    try:
        return function(payload)
    finally:
        timer.cancel()
