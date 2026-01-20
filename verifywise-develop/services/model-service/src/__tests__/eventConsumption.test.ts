import { eventHandlerService, DomainEvent } from '../services/EventHandlerService';
import ModelService from '../services/ModelService';
import ModelMetricsService from '../services/ModelMetricsService';
import { ModelStatus, ModelType } from '../types/model';
import { sequelize } from '../config/database';

describe('Event Consumption Tests', () => {
  beforeAll(async () => {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  describe('evaluation.completed event', () => {
    it('should handle evaluation.completed event and record metrics', async () => {
      // Create a model first
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.TRAINED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      // Create evaluation.completed event
      const event: DomainEvent = {
        id: 'event-123',
        type: 'evaluation.completed',
        source: 'evaluation-service',
        timestamp: new Date().toISOString(),
        correlationId: 'corr-123',
        payload: {
          evaluationId: 'eval-123',
          modelId: model.id,
          status: 'completed',
          results: {
            overallScore: 0.95,
            metrics: {
              accuracy: 0.92,
              precision: 0.89,
              recall: 0.91,
              f1Score: 0.90,
              auc: 0.94,
            },
            biasMetrics: {
              demographicParity: 0.05,
              equalizedOdds: 0.03,
            },
            fairnessMetrics: {
              disparateImpact: 0.98,
            },
            customMetrics: {
              customScore: 0.88,
            },
          },
          evaluationDate: new Date().toISOString(),
          testSuiteId: 'suite-123',
          datasetSize: 10000,
          evaluationContext: 'Production validation',
        },
        metadata: {
          version: '1.0',
          retryCount: 0,
        },
      };

      // Handle the event
      await eventHandlerService.handleEvent(event);

      // Verify metrics were recorded
      const metrics = await ModelMetricsService.getMetricsByModel(model.id);
      expect(metrics.length).toBe(1);
      expect(metrics[0].accuracy).toBe(0.92);
      expect(metrics[0].precision).toBe(0.89);
      expect(metrics[0].recall).toBe(0.91);
      expect(metrics[0].f1Score).toBe(0.90);
      expect(metrics[0].auc).toBe(0.94);
      expect(metrics[0].customMetrics).toMatchObject({
        overallScore: 0.95,
        demographicParity: 0.05,
        equalizedOdds: 0.03,
        disparateImpact: 0.98,
        customScore: 0.88,
      });
    });

    it('should skip evaluation.completed event if model does not exist', async () => {
      const event: DomainEvent = {
        id: 'event-456',
        type: 'evaluation.completed',
        source: 'evaluation-service',
        timestamp: new Date().toISOString(),
        correlationId: 'corr-456',
        payload: {
          evaluationId: 'eval-456',
          modelId: 'non-existent-model-id',
          status: 'completed',
          results: {
            metrics: {
              accuracy: 0.92,
            },
          },
          evaluationDate: new Date().toISOString(),
        },
        metadata: {
          version: '1.0',
          retryCount: 0,
        },
      };

      // Should not throw error, just log warning
      await expect(eventHandlerService.handleEvent(event)).resolves.not.toThrow();
    });

    it('should skip evaluation.completed event if status is not completed', async () => {
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.TRAINED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      const event: DomainEvent = {
        id: 'event-789',
        type: 'evaluation.completed',
        source: 'evaluation-service',
        timestamp: new Date().toISOString(),
        correlationId: 'corr-789',
        payload: {
          evaluationId: 'eval-789',
          modelId: model.id,
          status: 'failed',
          evaluationDate: new Date().toISOString(),
        },
        metadata: {
          version: '1.0',
          retryCount: 0,
        },
      };

      // Should not create metrics for failed evaluations
      await eventHandlerService.handleEvent(event);

      const metrics = await ModelMetricsService.getMetricsByModel(model.id);
      expect(metrics.length).toBe(0);
    });
  });

  describe('risk.identified event', () => {
    it('should handle risk.identified event and link risk to model', async () => {
      // Create a model first
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.TRAINED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      // Create risk.identified event
      const event: DomainEvent = {
        id: 'event-risk-123',
        type: 'risk.identified',
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        correlationId: 'corr-risk-123',
        payload: {
          riskId: 'risk-123',
          title: 'Data Privacy Risk',
          description: 'Model may expose sensitive data',
          category: 'privacy',
          severity: 'high',
          likelihood: 'likely',
          riskScore: 8.5,
          relatedEntityType: 'model',
          relatedEntityId: model.id,
          ownerId: 'user-123',
          mitigationStrategy: 'Implement data anonymization',
        },
        metadata: {
          version: '1.0',
          retryCount: 0,
        },
      };

      // Handle the event
      await eventHandlerService.handleEvent(event);

      // Verify risk was linked to model
      const updatedModel = await ModelService.getModel(model.id);
      expect(updatedModel?.metadata?.risks).toBeDefined();
      expect(updatedModel?.metadata?.risks).toHaveLength(1);
      expect(updatedModel?.metadata?.risks[0]).toMatchObject({
        riskId: 'risk-123',
        title: 'Data Privacy Risk',
        category: 'privacy',
        severity: 'high',
        riskScore: 8.5,
      });
      expect(updatedModel?.metadata?.riskCount).toBe(1);
      expect(updatedModel?.metadata?.overallRiskLevel).toBe('high');
    });

    it('should handle multiple risks and calculate overall risk level', async () => {
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.TRAINED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      // Add first risk (medium severity)
      const event1: DomainEvent = {
        id: 'event-risk-1',
        type: 'risk.identified',
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        payload: {
          riskId: 'risk-1',
          title: 'Performance Risk',
          category: 'performance',
          severity: 'medium',
          likelihood: 'possible',
          riskScore: 5.0,
          relatedEntityType: 'model',
          relatedEntityId: model.id,
        },
      };

      await eventHandlerService.handleEvent(event1);

      // Add second risk (critical severity)
      const event2: DomainEvent = {
        id: 'event-risk-2',
        type: 'risk.identified',
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        payload: {
          riskId: 'risk-2',
          title: 'Security Risk',
          category: 'security',
          severity: 'critical',
          likelihood: 'almost_certain',
          riskScore: 9.5,
          relatedEntityType: 'model',
          relatedEntityId: model.id,
        },
      };

      await eventHandlerService.handleEvent(event2);

      // Verify overall risk level is critical (highest severity)
      const updatedModel = await ModelService.getModel(model.id);
      expect(updatedModel?.metadata?.risks).toHaveLength(2);
      expect(updatedModel?.metadata?.riskCount).toBe(2);
      expect(updatedModel?.metadata?.overallRiskLevel).toBe('critical');
    });

    it('should skip risk.identified event if not related to a model', async () => {
      const event: DomainEvent = {
        id: 'event-risk-project',
        type: 'risk.identified',
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        payload: {
          riskId: 'risk-project-123',
          title: 'Project Risk',
          category: 'project',
          severity: 'high',
          likelihood: 'likely',
          riskScore: 8.0,
          relatedEntityType: 'project',
          relatedEntityId: 'project-123',
        },
      };

      // Should not throw error, just skip processing
      await expect(eventHandlerService.handleEvent(event)).resolves.not.toThrow();
    });

    it('should not add duplicate risks to model', async () => {
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.TRAINED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      const event: DomainEvent = {
        id: 'event-risk-dup',
        type: 'risk.identified',
        source: 'risk-service',
        timestamp: new Date().toISOString(),
        payload: {
          riskId: 'risk-dup-123',
          title: 'Duplicate Risk',
          category: 'test',
          severity: 'low',
          likelihood: 'rare',
          riskScore: 2.0,
          relatedEntityType: 'model',
          relatedEntityId: model.id,
        },
      };

      // Handle the event twice
      await eventHandlerService.handleEvent(event);
      await eventHandlerService.handleEvent(event);

      // Verify risk was only added once
      const updatedModel = await ModelService.getModel(model.id);
      expect(updatedModel?.metadata?.risks).toHaveLength(1);
      expect(updatedModel?.metadata?.riskCount).toBe(1);
    });
  });

  describe('Unknown event types', () => {
    it('should handle unknown event types gracefully', async () => {
      const event: DomainEvent = {
        id: 'event-unknown',
        type: 'unknown.event.type',
        source: 'unknown-service',
        timestamp: new Date().toISOString(),
        payload: {},
      };

      // Should not throw error
      await expect(eventHandlerService.handleEvent(event)).resolves.not.toThrow();
    });
  });
});
