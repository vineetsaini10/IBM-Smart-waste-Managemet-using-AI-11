const request = require('supertest');
const express = require('express');
const aiRoutes = require('../ai');

// Minimal Express app for testing the router
const app = express();
app.use(express.json());
app.use('/api/v1/ai', aiRoutes);

// Mock aiService
jest.mock('../../services/aiService', () => ({
  predictWaste: jest.fn().mockResolvedValue({
    class: 'dry',
    confidence: 0.95,
    is_confident: true,
    probabilities: { dry: 0.95, wet: 0.05 }
  }),
  detectHotspots: jest.fn().mockResolvedValue({
    clusters: [{ lat: 10, long: 20, weight: 5, risk_level: 'high' }]
  }),
  predictTrend: jest.fn().mockResolvedValue([
    { date: '2023-01-01', predicted_amount: 100 }
  ])
}));

// Mock auth middleware
jest.mock('../../middleware/auth', () => ({
  authenticate: (req, res, next) => next(),
  authorize: () => (req, res, next) => next()
}));

// Mock Complaint and Hotspot models
jest.mock('../../models/Hotspot', () => ({
  find: jest.fn().mockReturnValue({
    populate: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([])
        })
      })
    })
  })
}));

jest.mock('../../models/Complaint', () => ({
  find: jest.fn().mockReturnValue({
    select: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue([])
    })
  })
}));

describe('AI Routes', () => {
  it('should return 400 for /predict-waste if no image is uploaded', async () => {
    const res = await request(app).post('/api/v1/ai/predict-waste');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 400 for /detect-hotspot if coordinates are invalid', async () => {
    const res = await request(app).post('/api/v1/ai/detect-hotspot').send({ coordinates: "invalid" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 200 for /detect-hotspot with valid coordinates', async () => {
    const res = await request(app)
      .post('/api/v1/ai/detect-hotspot')
      .send({ coordinates: [{ lat: 10, long: 20 }] });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('should return 400 for /predict-trend with invalid historical_data', async () => {
    const res = await request(app).post('/api/v1/ai/predict-trend').send({ historical_data: "invalid" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
