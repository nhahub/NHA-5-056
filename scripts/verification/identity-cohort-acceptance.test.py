import importlib.util, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('cohort',Path(__file__).with_name('identity-cohort-acceptance.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class CohortTests(unittest.TestCase):
    def test_unavailable_not_correct_rejection(self):
        c=m.counts();m.record(c,{'face_match':'review'},{'face_match':'unavailable'});r=m.metrics(c)['face_match'];self.assertEqual(r['tn'],0);self.assertEqual(r['unavailable_rate'],1);self.assertIsNone(r['false_pass_rate_decided_negatives'])
    def test_rates(self):
        c=m.counts()
        for t,g in [('pass','pass'),('pass','review'),('review','review'),('review','pass'),('review','not_checked')]:m.record(c,{'face_match':t},{'face_match':g})
        r=m.metrics(c)['face_match'];self.assertEqual(r['false_pass_rate_decided_negatives'],.5);self.assertEqual(r['false_review_rate_decided_positives'],.5);self.assertEqual(r['unavailable_rate'],.2)
    def test_missing_label(self):
        c=m.counts();m.record(c,{'ocr':'pass'},{'ocr':'pass','face_match':'review'});self.assertEqual(sum(c['face_match'].values()),0)
    def test_empty_denominator(self):self.assertIsNone(m.metrics(m.counts())['ocr']['unavailable_rate'])
if __name__=='__main__':unittest.main()
