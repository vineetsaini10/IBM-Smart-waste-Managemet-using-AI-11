const axios = require('axios');
const FormData = require('form-data');
const logger = require('../utils/logger');

const rawAIML = (process.env.AIML_SERVICE_URL || process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const AIML_BASE_URL = rawAIML.endsWith('/api/v1') ? rawAIML : `${rawAIML}/api/v1`;

class AIService {
  async predictWaste(fileBuffer, mimeType, filename) {
    try {
      const form = new FormData();
      const safeMimeType = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
      form.append('file', fileBuffer, {
        filename: filename || 'waste-image.jpg',
        contentType: safeMimeType,
      });

      const response = await axios.post(`${AIML_BASE_URL}/predict-waste`, form, {
        headers: form.getHeaders(),
        timeout: 60000,
      });

      const payload = response.data;
      if (!payload || (!payload.waste_type && !payload.class)) {
        throw new Error('AIML service returned an invalid prediction payload');
      }
      return payload;
    } catch (error) {
      logger.error('Error calling AIML /predict-waste:', error.message);
      throw error;
    }
  }

  async classifyFromUrl(imageUrl) {
    try {
      const imageResponse = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 10000,
      });

      const contentType = imageResponse.headers['content-type'] || 'image/jpeg';
      const fileBuffer = Buffer.from(imageResponse.data);
      return this.predictWaste(fileBuffer, contentType, 'remote-image');
    } catch (error) {
      logger.error('Error classifying image from URL:', error.message);
      throw error;
    }
  }

  async detectHotspots(coordinates) {
    try {
      const response = await axios.post(`${AIML_BASE_URL}/detect-hotspot`, { coordinates }, {
        timeout: 30000,
      });
      return response.data;
    } catch (error) {
      logger.error('Error calling AIML /detect-hotspot:', error.message);
      throw error;
    }
  }

  async predictTrend(historicalData, forecastDays = 30) {
    try {
      const response = await axios.post(`${AIML_BASE_URL}/predict-trend`, {
        historical_data: historicalData,
        forecast_days: forecastDays,
      }, {
        timeout: 60000,
      });
      return response.data;
    } catch (error) {
      logger.error('Error calling AIML /predict-trend:', error.message);
      throw error;
    }
  }
}

module.exports = new AIService();
