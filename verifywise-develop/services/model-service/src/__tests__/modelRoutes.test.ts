import request from 'supertest';
import express from 'express';
import modelRoutes from '../routes/modelRoutes';

// Mock the dependencies
jest.mock('../controllers/ModelController');
jest.mock('../controllers/ModelMetricsController');
jest.mock('../controllers/MLFlowController');
jest.mock('../middleware/validation');

const app = express();
app.use(express.json());
app.use('/api/models', modelRoutes);

describe('Model Routes', () => {
  describe('Model Metrics Endpoints', () => {
    it('should have POST /api/models/:id/metrics endpoint', async () => {
      const response = await request(app)
        .post('/api/models/test-id/metrics')
        .send({
          accuracy: 0.95,
          precision: 0.92,
          recall: 0.88,
          f1Score: 0.90,
        });

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics');

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics/latest endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics/latest');

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics/history endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics/history');

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics/aggregated endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics/aggregated');

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics/trend endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics/trend')
        .query({ metric: 'accuracy' });

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have GET /api/models/:id/metrics/compare endpoint', async () => {
      const response = await request(app)
        .get('/api/models/test-id/metrics/compare')
        .query({ versionIds: 'version1,version2' });

      // We expect the route to exist (not 404)
      expect(response.status).not.toBe(404);
    });

    it('should have individual metrics CRUD endpoints', async () => {
      // GET specific metrics
      const getResponse = await request(app)
        .get('/api/models/metrics/metrics-id');
      expect(getResponse.status).not.toBe(404);

      // PUT specific metrics
      const putResponse = await request(app)
        .put('/api/models/metrics/metrics-id')
        .send({ accuracy: 0.96 });
      expect(putResponse.status).not.toBe(404);

      // DELETE specific metrics
      const deleteResponse = await request(app)
        .delete('/api/models/metrics/metrics-id');
      expect(deleteResponse.status).not.toBe(404);
    });
  });
});