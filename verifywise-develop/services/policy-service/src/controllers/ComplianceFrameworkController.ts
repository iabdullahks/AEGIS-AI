import { Request, Response, NextFunction } from 'express';
import ComplianceFrameworkService from '../services/ComplianceFrameworkService';
import { ComplianceFrameworkAttributes, CreateControlMappingDTO, PaginationParams } from '../types/policy';

export class ComplianceFrameworkController {
  private frameworkService: ComplianceFrameworkService;

  constructor() {
    this.frameworkService = new ComplianceFrameworkService();
  }

  createFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: Omit<ComplianceFrameworkAttributes, 'id' | 'createdAt' | 'updatedAt'> = req.body;
      const framework = await this.frameworkService.createFramework(data);
      
      res.status(201).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  getFrameworkById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const framework = await this.frameworkService.getFrameworkById(id);
      
      if (!framework) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  getFrameworkByCode = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { code } = req.params;
      const framework = await this.frameworkService.getFrameworkByCode(code as any);
      
      if (!framework) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  getFrameworks = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;

      const pagination: PaginationParams = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sortBy: req.query.sortBy as string,
        sortOrder: (req.query.sortOrder as 'ASC' | 'DESC') || 'ASC',
      };

      const result = await this.frameworkService.getFrameworks(isActive, pagination);
      
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  updateFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const data: Partial<ComplianceFrameworkAttributes> = req.body;
      
      const framework = await this.frameworkService.updateFramework(id, data);
      
      if (!framework) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.frameworkService.deleteFramework(id);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        message: 'Compliance framework deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  activateFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const framework = await this.frameworkService.activateFramework(id);
      
      if (!framework) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  deactivateFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const framework = await this.frameworkService.deactivateFramework(id);
      
      if (!framework) {
        res.status(404).json({
          success: false,
          error: 'Compliance framework not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: framework,
      });
    } catch (error) {
      next(error);
    }
  };

  // Control Mapping endpoints
  createControlMapping = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: CreateControlMappingDTO = req.body;
      const mapping = await this.frameworkService.createControlMapping(data);
      
      res.status(201).json({
        success: true,
        data: mapping,
      });
    } catch (error) {
      next(error);
    }
  };

  getControlMappingById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const mapping = await this.frameworkService.getControlMappingById(id);
      
      if (!mapping) {
        res.status(404).json({
          success: false,
          error: 'Control mapping not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: mapping,
      });
    } catch (error) {
      next(error);
    }
  };

  getControlMappingsByPolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { policyId } = req.params;
      const mappings = await this.frameworkService.getControlMappingsByPolicy(policyId);
      
      res.status(200).json({
        success: true,
        data: mappings,
      });
    } catch (error) {
      next(error);
    }
  };

  getControlMappingsByFramework = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { frameworkId } = req.params;
      const mappings = await this.frameworkService.getControlMappingsByFramework(frameworkId);
      
      res.status(200).json({
        success: true,
        data: mappings,
      });
    } catch (error) {
      next(error);
    }
  };

  updateControlMapping = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const data: Partial<CreateControlMappingDTO> = req.body;
      
      const mapping = await this.frameworkService.updateControlMapping(id, data);
      
      if (!mapping) {
        res.status(404).json({
          success: false,
          error: 'Control mapping not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: mapping,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteControlMapping = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.frameworkService.deleteControlMapping(id);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Control mapping not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        message: 'Control mapping deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };
}

export default ComplianceFrameworkController;
