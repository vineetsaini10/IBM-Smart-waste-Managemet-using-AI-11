import unittest
from fastapi.testclient import TestClient
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from main import app

client = TestClient(app)

class TestAIMLSmoke(unittest.TestCase):
    def test_health_check(self):
        response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
        
    def test_predict_waste_no_file(self):
        response = client.post("/api/v1/predict-waste")
        # FastAPI returns 422 for missing required form fields
        self.assertEqual(response.status_code, 422)

    def test_detect_hotspot_invalid(self):
        response = client.post("/api/v1/detect-hotspot", json={})
        self.assertEqual(response.status_code, 422)

if __name__ == '__main__':
    unittest.main()
