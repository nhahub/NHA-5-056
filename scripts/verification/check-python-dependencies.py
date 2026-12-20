"""Read-only exact-pin check for the isolated AI test environment, not a resolver."""
import argparse
import importlib.metadata
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2] / 'apps' / 'ai' / 'verification'


def read_pins(filename, seen=None):
    seen = set() if seen is None else seen
    path = (ROOT / filename).resolve()
    if path.parent != ROOT.resolve():
        raise ValueError('Requirement include outside verification directory')
    if path in seen:
        return {}
    seen.add(path)
    pins = {}
    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.partition('#')[0].strip()
        if not line:
            continue
        if line.startswith('-r '):
            entries = read_pins(line[3:].strip(), seen)
        else:
            match = re.fullmatch(r'([A-Za-z0-9_.-]+)==([^\s;]+)', line)
            if not match:
                raise ValueError(f'Unsupported requirement syntax in {path.name}')
            entries = {match[1]: match[2]}
        for name, version in entries.items():
            if name in pins and pins[name] != version:
                raise ValueError(f'Conflicting pins: {name}')
            pins[name] = version
    return pins


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--models', action='store_true', help='Also check experimental AI model package pins')
    args = parser.parse_args()
    pins = read_pins('requirements-test.txt')
    if args.models:
        for name, version in read_pins('requirements-models.txt').items():
            if name in pins and pins[name] != version:
                raise ValueError(f'Conflicting pins: {name}')
            pins[name] = version
    runtime_ok = sys.version_info[:2] == (3, 11)
    print(f"{'PASS' if runtime_ok else 'BLOCKED'} Python {sys.version.split()[0]} (expected 3.11.x)")
    failures = 0
    for name, expected in sorted(pins.items()):
        try:
            actual = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            actual = 'not installed'
        ok = actual == expected
        failures += not ok
        print(f"{'PASS' if ok else 'BLOCKED'} {name}: installed {actual}, required {expected}")
    print(f'{len(pins)-failures}/{len(pins)} direct pins match; transitive resolution, model weights and pip check remain separate.')
    return 0 if runtime_ok and not failures else 1


if __name__ == '__main__':
    sys.exit(main())
