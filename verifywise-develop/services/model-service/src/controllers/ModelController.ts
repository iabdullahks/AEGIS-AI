import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import ModelService from '../services/ModelService';
import ModelVersionService from '../services/ModelVersionService';
import { logger } from '../utils/logger';
import { ModelStatus, ModelType } from '../types/model';

export class ModelController {
  async createModel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const model = await ModelService.createModel(req.body);

      res.status(201).json({
        success: true,
        data: model,
        message: 'Model created successfully',
      });
    } catch (error) {
      logger.error('Error creating model', { error, body: req.body });
      next(error);
    }
  }

  async getModel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const includeRelations = req.query.include === 'true';

      const model = await ModelService.getModel(id, includeRelations);

      if (!model) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        data: model,
      });
    } catch (error) {
      logger.error('Error retrieving model', { error, modelId: req.params.id });
      next(error);
    }
  }

  async getModels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        sortBy = 'createdAt',
        sortOrder = 'DESC',
        ownerId,
        projectId,
        status,
        type,
        search,
        tags,
      } = req.query;

      const filters = {
        ...(ownerId && { ownerId: ownerId as string }),
        ...(projectId && { projectId: projectId as string }),
        ...(status && { status: status as ModelStatus }),
        ...(type && { type: type as ModelType }),
        ...(search && { search: search as string }),
        ...(tags && { tags: (tags as string).split(',') }),
      };

      const pagination = {
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'ASC' | 'DESC',
      };

      const result = await ModelService.getModels(filters, pagination);

      res.json({
        success: true,
        data: result.models,
        pagination: {
          page: result.page,
          limit: pagination.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      logger.error('Error retrieving models', { error, query: req.query });
      next(error);
    }
  }

  async updateModel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const { id } = req.params;
      const model = await ModelService.updateModel(id, req.body);

      if (!model) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        data: model,
        message: 'Model updated successfully',
      });
    } catch (error) {
      logger.error('Error updating model', { error, modelId: req.params.id, body: req.body });
      next(error);
    }
  }

  async deleteModel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const deleted = await ModelService.deleteModel(id);

      if (!deleted) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        message: 'Model deleted successfully',
      });
    } catch (error) {
      logger.error('Error deleting model', { error, modelId: req.params.id });
      next(error);
    }
  }

  async updateModelStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const { id } = req.params;
      const { status } = req.body;

      const model = await ModelService.updateModelStatus(id, status);

      if (!model) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      res.json({
        success: true,
        data: model,
        message: 'Model status updated successfully',
      });
    } catch (error) {
      logger.error('Error updating model status', { 
        error, 
        modelId: req.params.id, 
        status: req.body.status 
      });
      next(error);
    }
  }

  async getModelVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const {
        page = 1,
        limit = 10,
        sortBy = 'createdAt',
        sortOrder = 'DESC',
      } = req.query;

      // Verify model exists
      const modelExists = await ModelService.modelExists(id);
      if (!modelExists) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      const filters = { modelId: id };
      const pagination = {
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10),
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'ASC' | 'DESC',
      };

      const result = await ModelVersionService.getVersions(filters, pagination);

      res.json({
        success: true,
        data: result.versions,
        pagination: {
          page: result.page,
          limit: pagination.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      logger.error('Error retrieving model versions', { 
        error, 
        modelId: req.params.id, 
        query: req.query 
      });
      next(error);
    }
  }

  async createModelVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
        return;
      }

      const { id } = req.params;

      // Verify model exists
      const modelExists = await ModelService.modelExists(id);
      if (!modelExists) {
        res.status(404).json({
          error: 'Model not found',
          message: `Model with id ${id} does not exist`,
        });
        return;
      }

      const versionData = {
        ...req.body,
        modelId: id,
      };

      const version = await ModelVersionService.createVersion(versionData);

      res.status(201).json({
        success: true,
        data: version,
        message: 'Model version created successfully',
      });
    } catch (error) {
      logger.error('Error creating model version', { 
        error, 
        modelId: req.params.id, 
        body: req.body 
      });
      next(error);
    }
  }

  async getModelStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ownerId } = req.query;

      const stats = await ModelService.getModelStats(ownerId as string);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Error retrieving model statistics', { error, query: req.query });
      next(error);
    }
  }

  async searchModels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { q: query, ownerId, projectId, status, type } = req.query;

      if (!query) {
        res.status(400).json({
          error: 'Query parameter is required',
          message: 'Please provide a search query using the "q" parameter',
        });
        return;
      }

      const filters = {
        ...(ownerId && { ownerId: ownerId as string }),
        ...(projectId && { projectId: projectId as string }),
        ...(status && { status: status as ModelStatus }),
        ...(type && { type: type as ModelType }),
      };

      const models = await ModelService.searchModels(query as string, filters);

      res.json({
        success: true,
        data: models,
        query: query as string,
      });
    } catch (error) {
      logger.error('Error searching models', { error, query: req.query });
      next(error);
    }
  }
}

export default new ModelController();