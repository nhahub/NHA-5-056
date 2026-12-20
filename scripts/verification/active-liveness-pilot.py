"""Experimental offline movement challenge, not a biometric or production security decision.
Run only with explicit consent on a local computer. No files, network, or identity records.
"""
import argparse
import secrets
import time
from dataclasses import dataclass, field

@dataclass
class Challenge:
    directions: tuple = field(default_factory=lambda: ('left','right') if secrets.randbelow(2)==0 else ('right','left'))
    started: float = field(default_factory=time.monotonic)
    step: int = 0
    streak: int = 0
    last: float = -1.0
    done: bool = False
    failed: bool = False
    @property
    def sequence(self): return ('center',self.directions[0],'center',self.directions[1],'center')
    @property
    def prompt(self): return 'complete' if self.done else 'retry' if self.failed else self.sequence[self.step]
    def observe(self, faces, width, height, now):
        # Three separate observations over at least 400 ms per step. The camera
        # capture loop is local only; this is not cryptographic frame provenance.
        if self.done or self.failed: return self.prompt
        if now-self.started>30 or now<self.started or width<=0 or height<=0:
            self.failed=True;return self.prompt
        if now-self.last<.20:return self.prompt
        self.last=now
        if len(faces)!=1:
            self.streak=0;return self.prompt
        x,y,w,h=faces[0]
        if w<width*.16 or h<height*.20 or w>width*.65 or x<0 or y<0 or x+w>width or y+h>height:
            self.streak=0;return self.prompt
        cx=(x+w/2)/width;cy=(y+h/2)/height
        zone='left' if cx<.36 else 'right' if cx>.64 else 'center' if .43<=cx<=.57 else 'transition'
        if zone==self.prompt and .25<=cy<=.75:self.streak+=1
        else:self.streak=0
        if self.streak>=3:
            self.step+=1;self.streak=0
            if self.step==len(self.sequence):self.done=True
        return self.prompt


def detector():
    import cv2
    model=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
    if model.empty():raise RuntimeError('Face detector unavailable')
    return model


def run(camera):
    import cv2
    cap=cv2.VideoCapture(camera)
    try:
        if not cap.isOpened(): print('BLOCKED: local camera unavailable');return 2
        model=detector();ch=Challenge()
        while not ch.done and not ch.failed:
            ok,frame=cap.read()
            if not ok:print('BLOCKED: camera frame unavailable');return 2
            frame=cv2.flip(frame,1);height,width=frame.shape[:2]
            gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
            faces=model.detectMultiScale(gray,scaleFactor=1.1,minNeighbors=6,minSize=(80,80))
            ch.observe(faces,width,height,time.monotonic())
            cv2.putText(frame,'Move face to '+ch.prompt+' | ESC to cancel',(10,30),cv2.FONT_HERSHEY_SIMPLEX,.65,(0,255,255),2)
            cv2.imshow('Tabibi Go - Offline movement pilot',frame)
            if cv2.waitKey(20)&255==27:print('CANCELLED');return 2
        print('Movement observed (NOT identity or liveness proof)' if ch.done else 'REVIEW: movement challenge timed out')
        return 0 if ch.done else 1
    finally:
        cap.release()
        try:cv2.destroyAllWindows()
        except Exception:pass

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--camera',type=int,default=0);p.add_argument('--consent',action='store_true');a=p.parse_args()
    if not a.consent:print('BLOCKED: explicit local camera consent required');raise SystemExit(2)
    try:raise SystemExit(run(a.camera))
    except Exception:print('BLOCKED: local camera or OpenCV display unavailable');raise SystemExit(2)
