import { Request, Response, NextFunction } from 'express';
import PolicyService from '../services/PolicyService';
import { CreatePolicyDTO, UpdatePolicyDTO, PolicyFilter, PaginationParams } from '../types/policy';
import logger from '../utils/logger';

export class PolicyController {
  private policyService: PolicyService;

  constructor() {
    this.policyService = new PolicyService();
  }

  createPolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: CreatePolicyDTO = req.body;
      const policy = await this.policyService.createPolicy(data);
      
      res.status(201).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicyById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const policy = await this.policyService.getPolicyById(id);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicies = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filter: PolicyFilter = {
        status: req.query.status as any,
        category: req.query.category as any,
        ownerId: req.query.ownerId as string,
        tags: req.query.tags ? (req.query.tags as string).split(',') : undefined,
        search: req.query.search as string,
      };

      const pagination: PaginationParams = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sortBy: req.query.sortBy as string,
        sortOrder: (req.query.sortOrder as 'ASC' | 'DESC') || 'DESC',
      };

      const result = await this.policyService.getPolicies(filter, pagination);
      
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  updatePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const data: UpdatePolicyDTO = req.body;
      const userId = req.body.userId || 'system'; // Should come from auth middleware
      
      const policy = await this.policyService.updatePolicy(id, data, userId);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  deletePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.policyService.deletePolicy(id);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        message: 'Policy deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  approvePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { approvedBy } = req.body;
      
      const policy = await this.policyService.approvePolicy(id, approvedBy);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  rejectPolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const policy = await this.policyService.rejectPolicy(id);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  publishPolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const policy = await this.policyService.publishPolicy(id);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  archivePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const policy = await this.policyService.archivePolicy(id);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  submitForApproval = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const policy = await this.policyService.submitForApproval(id);
      
      if (!policy) {
        res.status(404).json({
          success: false,
          error: 'Policy not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policy,
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicyVersions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const versions = await this.policyService.getPolicyVersions(id);
      
      res.status(200).json({
        success: true,
        data: versions,
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicyVersion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id, version } = req.params;
      const policyVersion = await this.policyService.getPolicyVersion(id, version);
      
      if (!policyVersion) {
        res.status(404).json({
          success: false,
          error: 'Policy version not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        data: policyVersion,
      });
    } catch (error) {
      next(error);
    }
  };
}

export default PolicyController;
