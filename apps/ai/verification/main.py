import asyncio
import contextlib
import hmac
import json
import logging
import os
from fastapi import FastAPI, Request, HTTPException
from engine import analyze
from runtime import run_inference, inference_deadline
from readiness import model_status

# Fail startup rather than accept a malformed watchdog configuration.
inference_deadline()

log = logging.getLogger('verification')
if not log.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter('%(asctime)s %(levelname)s %(name)s: %(message)s'))
    log.addHandler(handler)
    log.setLevel(logging.INFO)

MAX_BODY = 22 * 1024 * 1024
lock = asyncio.Lock()
ready_state = {}


async def warm_models():
    """Load the enabled models once, before the first real request, and remember the result."""
    async with lock:
        ready_state.update(await asyncio.to_thread(model_status))
    log.info('models: %s', ', '.join(f'{k}={v}' for k, v in sorted(ready_state.items())))


@contextlib.asynccontextmanager
async def lifespan(_app):
    task = asyncio.create_task(warm_models()) if os.getenv('AI_PRELOAD_MODELS') == 'true' else None
    yield
    if task and not task.done():
        task.cancel()


app = FastAPI(title='Tabibi Go Internal Verification', docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


def authorized(request):
    secret = os.getenv('VERIFICATION_AI_SECRET', '')
    return len(secret) >= 32 and hmac.compare_digest(request.headers.get('authorization', '').encode(), ('Bearer '+secret).encode())


@app.middleware('http')
async def private_response(request, call_next):
    # AI requests/results contain sensitive identity material. Never cache responses.
    response = await call_next(request)
    response.headers['Cache-Control'] = 'private, no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


def check_transport(request, limit):
    if request.headers.get('content-type', '').split(';', 1)[0].strip().lower() != 'application/json':
        raise HTTPException(415, 'JSON required')
    if request.headers.get('content-encoding', 'identity').lower() != 'identity':
        raise HTTPException(415, 'Content encoding not supported')
    length = request.headers.get('content-length')
    if length is not None:
        if not length.isascii() or not length.isdecimal() or len(length) > 12:
            raise HTTPException(400, 'Invalid content length')
        if int(length) > limit:
            raise HTTPException(413, 'Request too large')


@app.get('/health')
def health():
    # Process liveness only: not proof that model weights are loaded (see /ready).
    return {'status': 'alive', 'faceConfigured': os.getenv('AI_FACE_ENABLED') == 'true', 'ocrConfigured': os.getenv('AI_OCR_ENABLED') == 'true', 'busy': lock.locked()}


@app.get('/ready')
async def ready(request: Request):
    """Loads the enabled models (first call can take a minute) and says which ones work."""
    if not authorized(request):
        raise HTTPException(401, 'Unauthorized')
    await warm_models()
    return {'ready': 'failed' not in ready_state.values(), 'models': dict(ready_state)}


@app.post('/v1/identity')
async def identity(request: Request):
    secret = os.getenv('VERIFICATION_AI_SECRET', '')
    if len(secret) < 32 or not hmac.compare_digest(request.headers.get('authorization', '').encode(), ('Bearer '+secret).encode()):
        raise HTTPException(401, 'Unauthorized')
    check_transport(request, MAX_BODY)
    if lock.locked():
        raise HTTPException(503, 'Busy', headers={'Retry-After': '30', 'X-Verification-Capacity': 'busy'})
    async with lock:
        body = bytearray()
        try:
            async with asyncio.timeout(30):
                async for chunk in request.stream():
                    if len(body) + len(chunk) > MAX_BODY:
                        raise HTTPException(413, 'Request too large')
                    body.extend(chunk)
            payload = json.loads(body)
            if not isinstance(payload, dict) or not isinstance(payload.get('front'), str) or not isinstance(payload.get('selfie'), str):
                raise ValueError()
            if payload.get('back') is not None and not isinstance(payload['back'], str):
                raise ValueError()
            for key in ('fullName', 'birthDate'):
                if not isinstance(payload.get(key), str) or len(payload[key]) > 300:
                    raise ValueError()
        except (ValueError, TypeError, TimeoutError):
            raise HTTPException(400, 'Invalid request') from None
        # Do not use cancellable async inference to release the lock while a CPU job is still running.
        task = asyncio.create_task(asyncio.to_thread(run_inference, analyze, payload))
        try:
            return await asyncio.shield(task)
        except asyncio.CancelledError:
            await task
            raise


@app.post('/v1/document')
@app.post('/v1/document-advisory')
async def document(request: Request):
    from document_intelligence import analyze_document, analyze_advisory
    advisory = request.url.path == '/v1/document-advisory'
    secret = os.getenv('VERIFICATION_AI_SECRET', '')
    if len(secret) < 32 or not hmac.compare_digest(request.headers.get('authorization', '').encode(), ('Bearer '+secret).encode()):
        raise HTTPException(401, 'Unauthorized')
    if os.getenv('AI_DOCUMENT_ENABLED') != 'true':
        raise HTTPException(503, 'Unavailable')
    check_transport(request, 8 * 1024 * 1024)
    if lock.locked():
        raise HTTPException(503, 'Busy', headers={'Retry-After': '30', 'X-Verification-Capacity': 'busy'})
    async with lock:
        body = bytearray()
        try:
            async with asyncio.timeout(30):
                async for chunk in request.stream():
                    if len(body) + len(chunk) > 8 * 1024 * 1024:
                        raise HTTPException(413, 'Request too large')
                    body.extend(chunk)
            payload = json.loads(body)
            if not isinstance(payload, dict) or not isinstance(payload.get('image'), str):
                raise ValueError()
            if advisory and (payload.get('mimeType') not in ('image/jpeg','image/png','image/webp','application/pdf') or not isinstance(payload.get('fullName'), str) or len(payload['fullName']) > 300):
                raise ValueError()
            if payload.get('extract') not in (None, 'national_id', 'document'):
                raise ValueError()
            candidates = payload.get('candidates')
            if not isinstance(candidates, list) or not 1 <= len(candidates) <= 60:
                raise ValueError()
            keys = set()
            for c in candidates:
                if not isinstance(c, dict) or not isinstance(c.get('key'), str) or not 1 <= len(c['key']) <= 60 or c['key'] in keys:
                    raise ValueError()
                keys.add(c['key'])
                labels = c.get('labels')
                if not isinstance(labels, list) or not 1 <= len(labels) <= 2 or any(not isinstance(s, str) or not 1 <= len(s) <= 200 for s in labels):
                    raise ValueError()
        except (ValueError, TypeError, TimeoutError):
            raise HTTPException(400, 'Invalid request') from None
        task = asyncio.create_task(asyncio.to_thread(run_inference, analyze_advisory if advisory else analyze_document, payload))
        try:
            return await asyncio.shield(task)
        except asyncio.CancelledError:
            await task
            raise
