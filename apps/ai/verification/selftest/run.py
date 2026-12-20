"""Self-test of the verification AI on synthetic documents (fake names and numbers, marked as tests).

Run it inside the models image, without network, and send the printed report back:

  docker run --rm --network none \
    -e AI_FACE_ENABLED=true -e AI_OCR_ENABLED=true -e AI_DOCUMENT_ENABLED=true \
    -v "${PWD}/apps/ai/verification/selftest:/app/selftest:ro" \
    tabibi-verification-ai:models python selftest/run.py

Optional, your own photos (they stay on your machine; nothing is saved or printed from them):
  -v "C:/path/to/my-photos:/photos:ro" ... python selftest/run.py --front /photos/front.jpg --selfie /photos/selfie.jpg --name "الاسم كما في البطاقة" --birth 1999-01-31

What it measures:
  photo checks  each sample's reasons vs. the expected problem (good photos must pass)
  ID text       OCR read the card, name on the card matches the form (and a wrong name does not), birth date from the ID number
  documents     the certificate type is recognised and the name on it matches
  face          only with --front/--selfie: same-person match and anti-spoof result
"""
import argparse
import base64
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')

from engine import analyze, image_from_base64  # noqa: E402
from image_checks import document_issues  # noqa: E402
from document_intelligence import analyze_advisory  # noqa: E402
from extract import parse_national_id  # noqa: E402
from readiness import model_status  # noqa: E402

EXPECT = {'blur': 'blurry', 'motion': 'blurry', 'dark': 'too_dark', 'bright': 'too_bright', 'glare': 'glare',
          'tiny': 'too_small', 'cut': 'cut_off', 'cut-side': 'cut_off', 'far': 'too_far', 'not_a_document': None}


def b64(path):
    return base64.b64encode(Path(path).read_bytes()).decode()


def pct(ok, total):
    return f'{ok}/{total} ({ok * 100 // max(total, 1)}%)'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--front')
    parser.add_argument('--selfie')
    parser.add_argument('--name', default='')
    parser.add_argument('--birth', default='')
    args = parser.parse_args()

    data = json.loads((HERE / 'samples' / 'labels.json').read_text(encoding='utf-8'))
    cases, requirements = data['cases'], data['requirements']
    started = time.time()
    status = model_status()
    print('== models:', ', '.join(f'{k}={v}' for k, v in sorted(status.items())), f'({time.time() - started:.0f}s to load)')

    # 1. Photo checks with reasons (no model weights needed)
    good_ok = good_n = bad_ok = bad_n = 0
    misses = []
    for case, lab in sorted(cases.items()):
        issues = document_issues(image_from_base64(b64(HERE / 'samples' / f'{case}.jpg')))
        problem = lab.get('problem', 'good')
        if problem in ('good', 'name_mismatch', 'wrong_document'):
            good_n += 1
            good_ok += not issues
            if issues:
                misses.append(f'{case}: flagged {issues}')
        else:
            bad_n += 1
            want = EXPECT.get(problem)
            hit = bool(issues) and (want is None or want in issues)
            bad_ok += hit
            if not hit:
                misses.append(f'{case}: expected {want or "a problem"}, got {issues or "nothing"}')
    print(f'== photo checks: good photos passed {pct(good_ok, good_n)}, problems caught with the right reason {pct(bad_ok, bad_n)}')
    for line in misses:
        print('   ', line)

    # 2. ID card text: OCR, name, birth date
    if status.get('ocr') == 'ready':
        os.environ['AI_FACE_ENABLED'] = 'false'
        counts, times, notes = Counter(), [], []
        for case, lab in sorted(cases.items()):
            if lab.get('kind') != 'id_front' or lab.get('quality') != 'pass':
                continue
            t = time.time()
            r = analyze({'front': b64(HERE / 'samples' / f'{case}.jpg'), 'fullName': lab['fullName'], 'birthDate': lab['birthDate']})
            times.append(time.time() - t)
            checks = r['checks']
            counts['cards'] += 1
            counts['ocr'] += checks['ocr'] == 'pass'
            want = lab.get('name', 'pass')
            counts['name'] += checks['name_match'] == want
            counts['birth'] += checks['birth_match'] == lab.get('birth', 'pass')
            if checks['name_match'] != want or checks['birth_match'] != lab.get('birth', 'pass'):
                notes.append(f'{case}: ocr={checks["ocr"]} name={checks["name_match"]} (want {want}) birth={checks["birth_match"]}')
            if lab.get('nationalId') and want == 'pass':
                fields = analyze_advisory({'image': b64(HERE / 'samples' / f'{case}.jpg'), 'mimeType': 'image/jpeg', 'fullName': '',
                                           'candidates': [{'key': 'id', 'labels': ['National ID front']}], 'extract': 'national_id'}).get('fields', {})
                truth = parse_national_id(lab['nationalId'])
                counts['ids'] += 1
                for key in ('nationalId', 'birthDate', 'gender'):
                    counts['id_' + key] += fields.get(key) == truth[key]
                    counts['id_wrong'] += bool(fields.get(key)) and fields.get(key) != truth[key]
                if fields.get('nationalId') != truth['nationalId']:
                    notes.append(f'{case}: national ID {"READ WRONG" if fields.get("nationalId") else "not read in full"}'
                                 f' (birth date {"read" if "birthDate" in fields else "not read"})')
        n = counts['cards']
        print(f'== ID text ({n} cards, {sum(times) / max(n, 1):.1f}s each): text read {pct(counts["ocr"], n)}, '
              f'name right {pct(counts["name"], n)}, birth date right {pct(counts["birth"], n)}')
        ids = counts['ids']
        print(f'== national ID number ({ids} cards): birth date from it {pct(counts["id_birthDate"], ids)}, '
              f'gender {pct(counts["id_gender"], ids)}, whole number {pct(counts["id_nationalId"], ids)}, '
              f'read wrong {counts["id_wrong"]} (must be 0; what is not read is left for the person to type)')
        for line in notes:
            print('   ', line)

        # 3. Professional documents: type and name
        os.environ['AI_DOCUMENT_ENABLED'] = 'true'
        counts, notes = Counter(), []
        for case, lab in sorted(cases.items()):
            if lab.get('kind') != 'document' or lab.get('quality') != 'pass':
                continue
            r = analyze_advisory({'image': b64(HERE / 'samples' / f'{case}.jpg'), 'mimeType': 'image/jpeg',
                                  'candidates': requirements, 'fullName': lab['fullName'], 'extract': 'document'})
            counts['docs'] += 1
            fields = r.get('fields', {})
            for key in ('documentNumber', 'expiresAt'):
                if key in lab and 'uploadedFor' not in lab:
                    counts[key + '_n'] += 1
                    counts[key] += fields.get(key) == lab[key]
                    counts[key + '_wrong'] += bool(fields.get(key)) and fields.get(key) != lab[key]
                    if fields.get(key) != lab[key]:
                        notes.append(f'{case}: {key} {"not read" if not fields.get(key) else "READ WRONG"}')
            counts['type'] += r['suggestedKey'] == lab['expectKey']
            counts['name'] += r['nameMatch'] == 'pass'
            if r['suggestedKey'] != lab['expectKey'] or r['nameMatch'] != 'pass':
                notes.append(f'{case}: type={r["suggestedKey"]} (want {lab["expectKey"]}) name={r["nameMatch"]} quality={r["quality"]} ocr={r["ocr"]}')
        n = counts['docs']
        print(f'== documents ({n}): type recognised {pct(counts["type"], n)}, name matches {pct(counts["name"], n)}')
        print(f'   number read {pct(counts["documentNumber"], counts["documentNumber_n"])}, expiry read {pct(counts["expiresAt"], counts["expiresAt_n"])}, '
              f'read wrong {counts["documentNumber_wrong"] + counts["expiresAt_wrong"]} (must be 0)')
        for line in notes:
            print('   ', line)
    else:
        print('== ID text and documents: skipped, OCR is', status.get('ocr'))

    # 4. Your own photos (optional)
    if args.front and args.selfie:
        os.environ['AI_FACE_ENABLED'] = 'true'
        t = time.time()
        r = analyze({'front': b64(args.front), 'selfie': b64(args.selfie), 'fullName': args.name, 'birthDate': args.birth})
        c = r['checks']
        print(f'== your photos ({time.time() - t:.1f}s): ' + ', '.join(f'{k}={c[k]}' for k in ('front_quality', 'selfie_quality', 'face_match', 'anti_spoof', 'ocr', 'name_match', 'birth_match')))
        print('   reasons:', json.dumps(r.get('issues', {})), '| recommendation:', r['recommendation'])
        if status.get('ocr') == 'ready':
            os.environ['AI_DOCUMENT_ENABLED'] = 'true'
            card = analyze_advisory({'image': b64(args.front), 'mimeType': 'image/jpeg', 'fullName': '', 'extract': 'national_id',
                                     'candidates': [{'key': 'id', 'labels': ['National ID front']}]}).get('fields', {})
            number = card.get('nationalId')
            print('   read from the card (check it yourself):',
                  f'birth date {card.get("birthDate", "not read")}, gender {card.get("gender", "not read")},',
                  f'number ending {number[-4:]}' if number else 'number not read in full')
    print(f'== done in {time.time() - started:.0f}s')


if __name__ == '__main__':
    main()
