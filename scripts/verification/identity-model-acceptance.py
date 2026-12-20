"""Opt-in real local AI HTTP acceptance with independently labelled test fixtures.
Does not start services, fetch remote images, or persist inputs/results.
"""
import argparse
import base64
import json
import os
from pathlib import Path
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
MAX_FILE = 5 * 1024 * 1024
MAX_RESULT = 16384
EXPECTED = {
    'genuine_match': {'front_quality':'pass','selfie_quality':'pass','face_match':'pass','anti_spoof':'pass','ocr':'pass','name_match':'pass','birth_match':'pass'},
    'different_person': {'face_match':'review','anti_spoof':'pass'},
    'presentation_attack': {'anti_spoof':'review'},
    'arabic_identity_mismatch': {'ocr':'pass','name_match':'review','birth_match':'review'},
}
CHECKS = {'front_quality','back_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match','document_authenticity','active_liveness'}
VALUES = {'pass','review','unavailable','not_checked'}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def outside_project(path):
    path = path.resolve(strict=True)
    if path.is_relative_to(ROOT):
        raise ValueError('Fixture must be outside repository')
    return path


def read_fixture(folder, filename):
    if not isinstance(filename, str) or not filename:
        raise ValueError('Invalid image path')
    path = outside_project(folder / filename)
    if not path.is_relative_to(folder) or not path.is_file():
        raise ValueError('Invalid image location')
    with path.open('rb') as stream:
        data = stream.read(MAX_FILE + 1)
    if not data or len(data) > MAX_FILE:
        raise ValueError('Invalid image length')
    return base64.b64encode(data).decode('ascii')


def load_cases(manifest):
    manifest = outside_project(manifest)
    with manifest.open('rb') as stream:
        raw = stream.read(65537)
    if len(raw) > 65536:
        raise ValueError('Oversized manifest')
    cases = json.loads(raw)
    if not isinstance(cases, dict) or set(cases) != set(EXPECTED):
        raise ValueError('Missing or unknown required cases')
    for name, case in cases.items():
        if not isinstance(case, dict) or not {'front','selfie','fullName','birthDate'} <= case.keys() or set(case) - {'front','selfie','back','fullName','birthDate'}:
            raise ValueError('Invalid case')
        if any(not isinstance(case[k], str) or not 1 <= len(case[k]) <= 300 for k in ('fullName','birthDate')):
            raise ValueError('Invalid identity fields')
        payload = {key:read_fixture(manifest.parent,case[key]) for key in ('front','selfie','back') if key in case}
        payload.update(fullName=case['fullName'], birthDate=case['birthDate'])
        yield name,payload


def request_json(opener, base, path, secret, payload=None):
    headers = {'Authorization':'Bearer '+secret}
    data = None
    if payload is not None:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(payload).encode()
    request = urllib.request.Request(base+path, data=data, headers=headers)
    with opener.open(request, timeout=240) as response:
        raw = response.read(MAX_RESULT+1)
    if len(raw)>MAX_RESULT:
        raise ValueError('Oversized result')
    return json.loads(raw)


def check_result(result, expected, back_required=False):
    if not isinstance(result, dict) or set(result) != {'version','checks','recommendation'} or result['version'] != 't14b-ai-v1':
        return False
    checks = result['checks']
    if not isinstance(checks, dict) or set(checks) != CHECKS or any(not isinstance(v,str) or v not in VALUES for v in checks.values()):
        return False
    if checks['active_liveness'] != 'not_checked' or checks['document_authenticity'] != 'not_checked':
        return False
    required = ['front_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match'] + (['back_quality'] if back_required else [])
    recommendation = 'manual_review' if any(checks[k] in ('unavailable','not_checked') for k in required) else 'additional_review' if any(checks[k]=='review' for k in required) else 'prechecks_passed'
    # No result is proof of approval. Check expected labels, not mere HTTP success.
    if expected == EXPECTED['genuine_match'] and recommendation != 'prechecks_passed':
        return False
    return result['recommendation']==recommendation and all(checks[k]==v for k,v in expected.items())


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest',type=Path,required=True)
    parser.add_argument('--port',type=int,default=8002)
    args=parser.parse_args()
    secret=os.getenv('VERIFICATION_AI_SECRET','')
    if os.getenv('TABIBI_AI_MODEL_ACCEPTANCE')!='isolated-consented-fixtures' or len(secret)<32 or not 1<=args.port<=65535:
        print('BLOCKED: isolated fixture opt-in, valid loopback port and service secret required')
        return 2
    base=f'http://127.0.0.1:{args.port}'
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
    try:
        health=request_json(opener,base,'/health',secret)
        if health.get('faceConfigured') is not True or health.get('ocrConfigured') is not True or health.get('busy') is not False:
            print('BLOCKED: both model flags must be enabled and service idle')
            return 2
        failed=0
        for name,payload in load_cases(args.manifest):
            try:
                result=request_json(opener,base,'/v1/identity',secret,payload)
                ok=check_result(result,EXPECTED[name], 'back' in payload)
            except Exception:
                ok=False
            print(f'{"PASS" if ok else "FAIL"}: {name}')
            failed+=not ok
        print(f'{len(EXPECTED)-failed}/{len(EXPECTED)} fixture cases passed; not a population accuracy estimate or live workflow certification.')
        return 1 if failed else 0
    except Exception:
        # Deliberately do not print paths, exception details or identity material.
        print('BLOCKED: local service or fixture validation failed')
        return 2


if __name__=='__main__':
    sys.exit(main())
