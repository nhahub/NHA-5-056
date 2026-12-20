import base64
import io
import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from main import app

class ApiTest(unittest.TestCase):
    def setUp(self):
        self.config = patch.dict(os.environ, {'VERIFICATION_AI_SECRET': 'a'*40, 'AI_FACE_ENABLED':'false', 'AI_OCR_ENABLED':'false'})
        self.config.start()
        self.client = TestClient(app)
        self.headers = {'Authorization': 'Bearer '+'a'*40}
        image=Image.new('RGB',(480,320),'white'); draw=ImageDraw.Draw(image)
        for x in range(0,480,20): draw.rectangle((x,0,x+9,319),fill='black')
        stream=io.BytesIO();image.save(stream,format='PNG');self.photo=base64.b64encode(stream.getvalue()).decode()
    def tearDown(self): self.config.stop(); self.client.close()
    def test_auth_and_health(self):
        self.assertEqual(self.client.post('/v1/identity',json={}).status_code,401)
        self.assertEqual(self.client.get('/health').json()['status'],'alive')
    def test_invalid_payload(self):
        self.assertEqual(self.client.post('/v1/identity',headers=self.headers,json={}).status_code,400)
    def test_private_transport_guards(self):
        self.assertEqual(self.client.get('/health').headers['cache-control'], 'private, no-store')
        self.assertEqual(self.client.post('/v1/identity', headers=self.headers, content='{}').status_code, 415)
        result=self.client.post('/v1/identity', headers={**self.headers,'Content-Encoding':'gzip'}, json={})
        self.assertEqual(result.status_code,415)
        self.assertEqual(result.headers['cache-control'],'private, no-store')
        result=self.client.post('/v1/identity', headers={**self.headers,'Content-Length':str(23*1024*1024)}, json={})
        self.assertEqual(result.status_code,413)
        result=self.client.post('/v1/identity',headers=self.headers,json={'front':self.photo,'selfie':self.photo,'back':{},'fullName':'Synthetic','birthDate':''})
        self.assertEqual(result.status_code,400)
    def test_real_image_quality_and_manual_fallback(self):
        response=self.client.post('/v1/identity',headers=self.headers,json={'front':self.photo,'selfie':self.photo,'fullName':'Synthetic Person','birthDate':'1999-01-01'})
        self.assertEqual(response.status_code,200)
        result=response.json(); self.assertEqual(result['checks']['front_quality'],'pass');self.assertEqual(result['checks']['face_match'],'not_checked');self.assertEqual(result['recommendation'],'manual_review')
        self.assertNotIn('Synthetic',response.text)
    def test_invalid_image_falls_back(self):
        response=self.client.post('/v1/identity',headers=self.headers,json={'front':'bad','selfie':self.photo,'fullName':'Synthetic Person','birthDate':'1999-01-01'})
        self.assertEqual(response.json()['checks']['front_quality'],'unavailable')

if __name__=='__main__':unittest.main()
