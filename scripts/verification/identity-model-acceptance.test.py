import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('acceptance',Path(__file__).with_name('identity-model-acceptance.py'))
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def result():
    checks = dict.fromkeys(a.CHECKS,'pass')
    checks.update(active_liveness='not_checked',document_authenticity='not_checked')
    return dict(version='t14b-ai-v1',checks=checks,recommendation='prechecks_passed')


class AcceptanceTests(unittest.TestCase):
    def test_pass_requires_model_labels(self):
        r=result();self.assertTrue(a.check_result(r,a.EXPECTED['genuine_match'],True))
        r['checks']['face_match']='unavailable';r['recommendation']='manual_review'
        self.assertFalse(a.check_result(r,a.EXPECTED['genuine_match'],True))

    def test_reject_claimed_liveness(self):
        r=result();r['checks']['active_liveness']='pass'
        self.assertFalse(a.check_result(r,a.EXPECTED['genuine_match']))

    def test_negative_case_needs_expected_label(self):
        r=result();self.assertFalse(a.check_result(r,a.EXPECTED['different_person']))
        r['checks']['face_match']='review';r['recommendation']='additional_review'
        self.assertTrue(a.check_result(r,a.EXPECTED['different_person']))

    def test_reject_raw_metadata(self):
        r=result();r['ocrText']='private'
        self.assertFalse(a.check_result(r,a.EXPECTED['genuine_match']))

    def test_genuine_case_required_back_failure(self):
        r=result();r['checks']['back_quality']='unavailable';r['recommendation']='manual_review'
        self.assertFalse(a.check_result(r,a.EXPECTED['genuine_match'],True))

    def test_reject_repo_file(self):
        with self.assertRaises(ValueError):a.outside_project(Path(__file__))

    def test_missing_scenarios(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'fixtures.json';p.write_text('{}')
            with self.assertRaises(ValueError):list(a.load_cases(p))

    def test_path_escape(self):
        with tempfile.TemporaryDirectory() as temp, tempfile.TemporaryDirectory() as other:
            p=Path(other)/'test.png';p.write_bytes(b'x')
            with self.assertRaises(ValueError):a.read_fixture(Path(temp),str(p))

    def test_oversize(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'test.png';p.write_bytes(b'xxxx')
            with patch.object(a,'MAX_FILE',3), self.assertRaises(ValueError):a.read_fixture(Path(temp),p.name)

    def test_redirect_disabled(self):
        self.assertIsNone(a.NoRedirect().redirect_request(None,None,302,None,None,'http://example.invalid'))


if __name__=='__main__':unittest.main()
