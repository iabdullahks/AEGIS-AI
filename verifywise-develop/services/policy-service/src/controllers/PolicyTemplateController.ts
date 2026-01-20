import { Request, Response, NextFunction } from 'express';
import PolicyTemplateService from '../services/PolicyTemplateService';
import { CreatePolicyTemplateDTO, UpdatePolicyTemplateDTO, PaginationParams } from '../types/policy';

export class PolicyTemplateController {
  private templateService: PolicyTemplateService;

  constructor() {
    this.templateService = new PolicyTemplateService();
  }

  createTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: CreatePolicyTemplateDTO = req.body;
      const template = await this.templateService.createTemplate(data);
      
      res.status(201).json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  };

  getTemplateById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const template = await this.templateService.getTemplateById(id);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Policy template not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  };

  getTemplates = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = req.query.category as any;
      const framework = req.query.framework as any;
      const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;

      const pagination: PaginationParams = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sortBy: req.query.sortBy as string,
        sortOrder: (req.query.sortOrder as 'ASC' | 'DESC') || 'DESC',
      };

      const result = await this.templateService.getTemplates(category, framework, isActive, pagination);
      
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  updateTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const data: UpdatePolicyTemplateDTO = req.body;
      
      const template = await this.templateService.updateTemplate(id, data);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Policy template not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.templateService.deleteTemplate(id);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Policy template not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        message: 'Policy template deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  getTemplatesByCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { category } = req.params;
      const templates = await this.templateService.getTemplatesByCategory(category as any);
      
      res.status(200).json({
        success: true,
        data: templates,
      });
    } catch (error) {
      next(error);
    }
  };

  getTemplatesByFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { framework } = req.params;
      const templates = await this.templateService.getTemplatesByFramework(framework as any);
      
      res.status(200).json({
        success: true,
        data: templates,
      });
    } catch (error) {
      next(error);
    }
  };

  searchTemplates = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { q } = req.query;
      
      if (!q || typeof q !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Search query is required',
        });
        return;
      }
      
      const templates = await this.templateService.searchTemplates(q);
      
      res.status(200).json({
        success: true,
        data: templates,
      });
    } catch (error) {
      next(error);
    }
  };

  substituteVariables = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { variables } = req.body;
      
      if (!variables || typeof variables !== 'object') {
        res.status(400).json({
          success: false,
          error: 'Variables object is required',
        });
        return;
      }
      
      const content = await this.templateService.substituteVariables(id, variables);
      
      res.status(200).json({
        success: true,
        data: { content },
      });
    } catch (error) {
      next(error);
    }
  };

  activateTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const template = await this.templateService.activateTemplate(id);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Policy template not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  };

  deactivateTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const template = await this.templateService.deactivateTemplate(id);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Policy template not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error) {
      next(error);
    }
  };
}

export default PolicyTemplateController;
