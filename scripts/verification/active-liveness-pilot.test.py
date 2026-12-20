import importlib.util, sys, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('pilot',Path(__file__).with_name('active-liveness-pilot.py'));m=importlib.util.module_from_spec(spec);sys.modules[spec.name]=m;spec.loader.exec_module(m)
class Movement(unittest.TestCase):
    def test_both_random_orders(self):
        for order in [('left','right'),('right','left')]:
            c=m.Challenge(order,0);now=0
            for zone in c.sequence:
                for _ in range(3):
                    now+=.25;c.observe([({'left':150,'center':400,'right':650}[zone],200,200,200)],1000,600,now)
            self.assertTrue(c.done)
    def test_stationary_does_not_finish(self):
        c=m.Challenge(('left','right'),0)
        for i in range(1,40):c.observe([(400,200,200,200)],1000,600,i*.25)
        self.assertEqual(c.prompt,'left');self.assertFalse(c.done)
    def test_multiple_faces_and_fast_repeats(self):
        c=m.Challenge(('left','right'),0);f=(400,200,200,200)
        for i in range(30):c.observe([f],1000,600,1+i*.001)
        self.assertEqual(c.streak,1);c.observe([f,f],1000,600,2);self.assertEqual(c.streak,0)
    def test_expired(self):
        c=m.Challenge(('left','right'),0);self.assertEqual(c.observe([],1000,600,31),'retry')
    def test_real_detector_blank_image(self):
        import numpy as np
        d=m.detector();self.assertEqual(len(d.detectMultiScale(np.zeros((480,640),dtype=np.uint8))),0)
if __name__=='__main__':unittest.main()
