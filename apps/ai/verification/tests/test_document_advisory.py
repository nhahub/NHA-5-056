import base64
import io
import os
import unittest
from unittest.mock import patch
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient
from main import app
from document_intelligence import analyze_advisory

class AdvisoryTest(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ, {'VERIFICATION_AI_SECRET':'a'*40,'AI_DOCUMENT_ENABLED':'true','AI_OCR_ENABLED':'true','AI_PDF_TEXT_ENABLED':'false','AI_PDF_SCAN_ENABLED':'false'});self.env.start()
        img=Image.new('RGB',(480,320),'white');d=ImageDraw.Draw(img)
        for x in range(0,480,20):d.rectangle((x,0,x+9,319),fill='black')
        b=io.BytesIO();img.save(b,format='PNG')
        self.payload={'image':base64.b64encode(b.getvalue()).decode(),'mimeType':'image/png','candidates':[{'key':'license','labels':['Practice license','ترخيص مزاولة المهنة']}],'fullName':'Synthetic Test'}
    def tearDown(self):self.env.stop()
    def test_only_flags_leave_service(self):
        class OCR:
            def predict(self,img):return [{'rec_texts':['Practice license','Synthetic Test']}]
        with patch('document_intelligence.ocr_model',return_value=OCR()):
            result=analyze_advisory(self.payload)
        self.assertEqual(result['nameMatch'],'pass');self.assertEqual(result['suggestedKey'],'license');self.assertNotIn('Synthetic',str(result))
    def test_no_ocr_is_manual(self):
        with patch.dict(os.environ,{'AI_OCR_ENABLED':'false'}):result=analyze_advisory(self.payload)
        self.assertEqual(result['ocr'],'unavailable');self.assertIsNone(result['suggestedKey'])
    def test_pdf_disabled_or_invalid(self):
        payload={**self.payload,'mimeType':'application/pdf','image':base64.b64encode(b'%PDF-invalid').decode()}
        self.assertEqual(analyze_advisory(payload)['ocr'],'unavailable')
        with patch.dict(os.environ,{'AI_PDF_TEXT_ENABLED':'true'}):self.assertEqual(analyze_advisory(payload)['ocr'],'unavailable')
    def test_http_requires_authorization_and_valid_shape(self):
        with TestClient(app) as c:
            self.assertEqual(c.post('/v1/document-advisory',json=self.payload).status_code,401)
            self.assertEqual(c.post('/v1/document-advisory',headers={'Authorization':'Bearer '+'a'*40},json={**self.payload,'fullName':123}).status_code,400)

    def test_real_text_pdf(self):
        import importlib.util
        import sys
        if sys.platform != 'linux' or not importlib.util.find_spec('pypdf'):
            self.skipTest('Linux optional PDF parser unavailable')
        stream=b'BT /F1 12 Tf 20 100 Td (Practice license Synthetic Test) Tj ET'
        objects=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',b'<< /Length '+str(len(stream)).encode()+b' >>\nstream\n'+stream+b'\nendstream']
        raw=bytearray(b'%PDF-1.4\n'); offsets=[]
        for i,obj in enumerate(objects,1):
            offsets.append(len(raw));raw.extend(f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n')
        xref=len(raw);raw.extend(b'xref\n0 6\n0000000000 65535 f \n')
        for off in offsets:raw.extend(f'{off:010d} 00000 n \n'.encode())
        raw.extend(f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
        with patch.dict(os.environ,{'AI_PDF_TEXT_ENABLED':'true'}):
            result=analyze_advisory({**self.payload,'mimeType':'application/pdf','image':base64.b64encode(raw).decode()})
        self.assertEqual(result['nameMatch'],'pass');self.assertEqual(result['suggestedKey'],'license');self.assertEqual(result['quality'],'not_checked')
