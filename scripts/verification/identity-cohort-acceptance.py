"""Opt-in local cohort evaluation: aggregate field/check error rates, no identity output."""
import argparse, importlib.util, json, os, sys, time, urllib.request
from pathlib import Path
spec=importlib.util.spec_from_file_location('acceptance',Path(__file__).with_name('identity-model-acceptance.py'))
base=importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
KEYS=('face_match','anti_spoof','ocr','name_match','birth_match')

def counts():
    return {k:dict(tp=0,tn=0,fp=0,fn=0,unavailable_positive=0,unavailable_negative=0) for k in KEYS}

def record(c,expected,checks):
    for k,truth in expected.items():
        got=checks.get(k)
        slot=('unavailable_positive' if truth=='pass' else 'unavailable_negative') if got not in ('pass','review') else ('tp' if got=='pass' else 'fn') if truth=='pass' else ('tn' if got=='review' else 'fp')
        c[k][slot]+=1

def metrics(c):
    def div(a,b): return round(a/b,6) if b else None
    return {k:{**v,'false_pass_rate_decided_negatives':div(v['fp'],v['tn']+v['fp']), 'false_review_rate_decided_positives':div(v['fn'],v['tp']+v['fn']), 'unavailable_rate':div(v['unavailable_positive']+v['unavailable_negative'],sum(v.values()))} for k,v in c.items()}

def load(path):
    path=base.outside_project(path)
    with path.open('rb') as f: raw=f.read(2_000_001)
    if len(raw)>2_000_000: raise ValueError('manifest too large')
    rows=json.loads(raw)
    if not isinstance(rows,list) or not 1<=len(rows)<=2000: raise ValueError('invalid cohort size')
    for r in rows:
        if not isinstance(r,dict) or not {'front','selfie','fullName','birthDate','expected'}<=r.keys() or set(r)-{'front','back','selfie','fullName','birthDate','expected'}: raise ValueError('invalid case')
        if not isinstance(r['expected'],dict) or not r['expected'] or any(k not in KEYS or v not in ('pass','review') for k,v in r['expected'].items()): raise ValueError('invalid labels')
        if any(not isinstance(r[k],str) or not 1<=len(r[k])<=300 for k in ('fullName','birthDate')): raise ValueError('invalid fields')
        for k in ('front','selfie','back'):
            if k in r: base.read_fixture(path.parent,r[k])
    return path.parent,rows

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--manifest',type=Path,required=True);p.add_argument('--port',type=int,default=8002);a=p.parse_args()
    secret=os.getenv('VERIFICATION_AI_SECRET','')
    if os.getenv('TABIBI_AI_MODEL_ACCEPTANCE')!='isolated-consented-fixtures' or len(secret)<32 or not 1<=a.port<=65535:
        print('BLOCKED: explicit isolated fixture opt-in, secret and port required');return 2
    endpoint=f'http://127.0.0.1:{a.port}'; opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),base.NoRedirect())
    try:
        folder,rows=load(a.manifest);h=base.request_json(opener,endpoint,'/health',secret)
        if h.get('faceConfigured') is not True or h.get('ocrConfigured') is not True or h.get('busy') is not False: raise ValueError('service not configured')
        c=counts();times=[];invalid=0
        for r in rows:
            start=time.monotonic()
            try:
                payload={k:base.read_fixture(folder,r[k]) for k in ('front','selfie','back') if k in r};payload.update(fullName=r['fullName'],birthDate=r['birthDate'])
                result=base.request_json(opener,endpoint,'/v1/identity',secret,payload)
                if not base.check_result(result,{},'back' in payload): raise ValueError('invalid response')
                checks=result['checks']
            except Exception: invalid+=1;checks={}
            times.append(time.monotonic()-start);record(c,r['expected'],checks)
        times.sort();print(json.dumps(dict(cases=len(rows),invalid_responses=invalid,checks=metrics(c),seconds_p50=round(times[(len(times)-1)//2],3),seconds_p95=round(times[(95*len(times)+99)//100-1],3),status='measurement_only_not_release_approval'),indent=2))
        incomplete=any(not(v['tp']+v['fn']) or not(v['tn']+v['fp']) or v['unavailable_positive'] or v['unavailable_negative'] for v in c.values())
        return 2 if invalid or incomplete else 0
    except Exception: print('BLOCKED: invalid isolated cohort or local service unavailable');return 2
if __name__=='__main__':sys.exit(main())
