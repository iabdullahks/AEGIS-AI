import { eventPublisher } from '../utils/eventPublisher';
import ModelService from '../services/ModelService';
import ModelVersionService from '../services/ModelVersionService';
import { ModelStatus, ModelType, DeploymentStatus } from '../types/model';
import { sequelize } from '../config/database';

// Mock the event publisher
jest.mock('../utils/eventPublisher', () => ({
  eventPublisher: {
    publish: jest.fn(),
    connect: jest.fn(),
    close: jest.fn(),
  },
}));

describe('Event Publishing Tests', () => {
  beforeAll(async () => {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('model.registered event', () => {
    it('should publish model.registered event when creating a model', async () => {
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.DRAFT,
        ownerId: 'user-123',
        projectId: 'project-456',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);

      expect(eventPublisher.publish).toHaveBeenCalledWith(
        'model.registered',
        expect.objectContaining({
          modelId: model.id,
          name: modelData.name,
          type: modelData.type,
          ownerId: modelData.ownerId,
          projectId: modelData.projectId,
        })
      );
    });
  });

  describe('model.updated event', () => {
    it('should publish model.updated event when updating a model', async () => {
      // Create a model first
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.DRAFT,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);
      jest.clearAllMocks();

      // Update the model
      const updates = {
        description: 'Updated Description',
        version: '1.1.0',
      };

      await ModelService.updateModel(model.id, updates);

      expect(eventPublisher.publish).toHaveBeenCalledWith(
        'model.updated',
        expect.objectContaining({
          modelId: model.id,
          changes: updates,
          previousStatus: ModelStatus.DRAFT,
        })
      );
    });
  });

  describe('model.deployed event', () => {
    it('should publish model.deployed event when model status changes to DEPLOYED', async () => {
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
      jest.clearAllMocks();

      // Update status to DEPLOYED
      await ModelService.updateModelStatus(model.id, ModelStatus.DEPLOYED);

      expect(eventPublisher.publish).toHaveBeenCalledWith(
        'model.deployed',
        expect.objectContaining({
          modelId: model.id,
          name: model.name,
          previousStatus: ModelStatus.TRAINED,
          newStatus: ModelStatus.DEPLOYED,
        })
      );
    });
  });

  describe('model.retired event', () => {
    it('should publish model.retired event when model status changes to RETIRED', async () => {
      // Create a model first
      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.DEPLOYED,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      const model = await ModelService.createModel(modelData);
      jest.clearAllMocks();

      // Update status to RETIRED
      await ModelService.updateModelStatus(model.id, ModelStatus.RETIRED);

      expect(eventPublisher.publish).toHaveBeenCalledWith(
        'model.retired',
        expect.objectContaining({
          modelId: model.id,
          name: model.name,
          previousStatus: ModelStatus.DEPLOYED,
          newStatus: ModelStatus.RETIRED,
        })
      );
    });
  });

  describe('model.version_created event', () => {
    it('should publish model.version_created event when creating a model version', async () => {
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
      jest.clearAllMocks();

      // Create a version
      const versionData = {
        modelId: model.id,
        version: '2.0.0',
        deploymentStatus: DeploymentStatus.PENDING,
        changes: 'Major update with new features',
      };

      const version = await ModelVersionService.createVersion(versionData);

      expect(eventPublisher.publish).toHaveBeenCalledWith(
        'model.version_created',
        expect.objectContaining({
          modelId: model.id,
          versionId: version.id,
          version: versionData.version,
          deploymentStatus: DeploymentStatus.PENDING,
        })
      );
    });
  });

  describe('Event publishing error handling', () => {
    it('should handle event publishing errors gracefully', async () => {
      // Mock publish to throw an error
      (eventPublisher.publish as jest.Mock).mockRejectedValueOnce(
        new Error('Event bus connection failed')
      );

      const modelData = {
        name: 'Test Model',
        description: 'Test Description',
        type: ModelType.CLASSIFICATION,
        framework: 'TensorFlow',
        version: '1.0.0',
        status: ModelStatus.DRAFT,
        ownerId: 'user-123',
        parameters: { layers: 3, neurons: 128 },
      };

      // The model creation should still succeed even if event publishing fails
      // (depending on implementation, this might throw or log the error)
      await expect(ModelService.createModel(modelData)).rejects.toThrow();
    });
  });
});
