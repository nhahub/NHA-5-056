import base64
import io
import os
import unittest
from unittest.mock import patch
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient
from main import app
from document_intelligence import classify

CANDIDATES = [{'key':'new_license','labels':['Practice license','ترخيص مزاولة المهنة']}, {'key':'degree','labels':['Graduation certificate','شهادة التخرج']}]

class DocumentTest(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'VERIFICATION_AI_SECRET':'a'*40,'AI_DOCUMENT_ENABLED':'true','AI_OCR_ENABLED':'false'})
        self.env.start(); self.client = TestClient(app); self.headers={'Authorization':'Bearer '+'a'*40}
        image=Image.new('RGB',(480,320),'white'); draw=ImageDraw.Draw(image)
        for x in range(0,480,20): draw.rectangle((x,0,x+9,319),fill='black')
        stream=io.BytesIO();image.save(stream,format='PNG');self.photo=base64.b64encode(stream.getvalue()).decode()
    def tearDown(self): self.client.close(); self.env.stop()
    def test_dynamic_arabic_english_and_ambiguous(self):
        self.assertEqual(classify(['ترخيص مزاولة المهنة'],CANDIDATES),'new_license')
        self.assertEqual(classify(['Graduation Certificate'],CANDIDATES),'degree')
        self.assertIsNone(classify(['Graduation certificate','Practice license'],CANDIDATES))
        self.assertIsNone(classify(['certificate'],CANDIDATES))
    def test_auth_flag_and_payload(self):
        self.assertEqual(self.client.post('/v1/document',json={}).status_code,401)
        self.assertEqual(self.client.post('/v1/document',headers=self.headers,json={'image':self.photo,'candidates':[]}).status_code,400)
        with patch.dict(os.environ,{'AI_DOCUMENT_ENABLED':'false'}):
            self.assertEqual(self.client.post('/v1/document',headers=self.headers,json={}).status_code,503)
    def test_quality_and_no_ocr_fallback(self):
        result=self.client.post('/v1/document',headers=self.headers,json={'image':self.photo,'candidates':CANDIDATES}).json()
        self.assertEqual(result['quality'],'pass');self.assertEqual(result['ocr'],'not_checked');self.assertIsNone(result['suggestedKey'])
    def test_mock_ocr_no_personal_text_returned(self):
        class OCR:
            def predict(self,image):return [{'rec_texts':['Graduation certificate','Synthetic private name']}]
        with patch.dict(os.environ,{'AI_OCR_ENABLED':'true'}),patch('document_intelligence.ocr_model',return_value=OCR()):
            response=self.client.post('/v1/document',headers=self.headers,json={'image':self.photo,'candidates':CANDIDATES})
        self.assertEqual(response.json()['suggestedKey'],'degree');self.assertNotIn('Synthetic',response.text)
    def test_invalid_image_fails_safe(self):
        result=self.client.post('/v1/document',headers=self.headers,json={'image':'bad','candidates':CANDIDATES}).json()
        self.assertEqual(result['quality'],'unavailable');self.assertIsNone(result['suggestedKey'])
