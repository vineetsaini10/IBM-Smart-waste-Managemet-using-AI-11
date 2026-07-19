const router = require('express').Router();
const multer = require('multer');
const { optionalAuth } = require('../middleware/auth');
const aiService = require('../services/aiService');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function sendSuccess(res, data, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, data, message });
}

function sendFail(res, status, message) {
  return res.status(status).json({ success: false, data: null, message });
}

function mapToLegacyClassification(payload) {
  const normalized = payload && typeof payload === 'object' ? payload : {};
  const label = normalized.waste_type || normalized.class || normalized.label || 'Unknown waste';
  return {
    label,
    confidence: normalized.confidence ?? 0,
    reliable: normalized.is_confident ?? false,
    all_scores: normalized.probabilities ?? null,
    model_version: normalized.model_version || 'aiml-v1',
  };
}

// Legacy classify route used by citizen report flow
router.post('/classify', optionalAuth, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return sendFail(res, 400, 'Image required');
    const prediction = await aiService.predictWaste(req.file.buffer, req.file.mimetype || 'image/jpeg', req.file.originalname || 'upload.jpg');
    return sendSuccess(res, { result: mapToLegacyClassification(prediction) }, 'Classification completed');
  } catch (err) {
    if (err.code === 'ECONNREFUSED') return sendFail(res, 503, 'AIML service unavailable');
    return next(err);
  }
});

module.exports = router;
