import unittest
from rules import CHECKS, compare_identity, summarize

class RulesTest(unittest.TestCase):
    def test_arabic_and_birth(self):
        self.assertEqual(compare_identity(['أحمد محمد', '٢٩٩٠١٠١١٢٣٤٥٦٧'], 'احمد محمد', '1999-01-01'), ('pass', 'pass'))
    def test_arabic_tatweel(self):
        self.assertEqual(compare_identity(["أحـمد محمـد", "٢٩٩٠١٠١١٢٣٤٥٦٧"], "احمد محمد", "1999-01-01"), ("pass", "pass"))
    def test_ambiguous(self):
        self.assertEqual(compare_identity(['أحمد محمد', '29901011234567', '29901011234568'], 'احمد محمد', '1999-01-01'), ('pass', 'review'))
    def test_mismatch(self):
        self.assertEqual(compare_identity(['أحمد محمد'], 'محمد أحمد', '1999-01-01'), ('review', 'review'))
    def test_no_auto_approval(self):
        checks = dict.fromkeys(CHECKS, 'pass')
        self.assertEqual(summarize(checks), 'prechecks_passed')
        checks['face_match'] = 'unavailable'
        self.assertEqual(summarize(checks), 'manual_review')
        checks['face_match'] = 'review'
        self.assertEqual(summarize(checks), 'additional_review')

if __name__ == '__main__': unittest.main()
