import { Request, Response, NextFunction } from 'express';
import PolicyDistributionService, { AcknowledgePolicyDTO } from '../services/PolicyDistributionService';

export class PolicyDistributionController {
  private distributionService: PolicyDistributionService;

  constructor() {
    this.distributionService = new PolicyDistributionService();
  }

  acknowledgePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: AcknowledgePolicyDTO = {
        policyId: req.body.policyId,
        userId: req.body.userId,
        version: req.body.version,
        ipAddress: req.ip || req.body.ipAddress,
        userAgent: req.get('user-agent') || req.body.userAgent,
      };

      const acknowledgment = await this.distributionService.acknowledgePolicy(data);
      
      res.status(201).json({
        success: true,
        data: acknowledgment,
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicyAcknowledgments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { policyId } = req.params;
      const acknowledgments = await this.distributionService.getPolicyAcknowledgments(policyId);
      
      res.status(200).json({
        success: true,
        data: acknowledgments,
      });
    } catch (error) {
      next(error);
    }
  };

  getUserAcknowledgments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const acknowledgments = await this.distributionService.getUserAcknowledgments(userId);
      
      res.status(200).json({
        success: true,
        data: acknowledgments,
      });
    } catch (error) {
      next(error);
    }
  };

  checkUserAcknowledgment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { policyId, userId } = req.params;
      const { version } = req.query;
      
      if (!version || typeof version !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Version query parameter is required',
        });
        return;
      }

      const hasAcknowledged = await this.distributionService.hasUserAcknowledged(
        policyId,
        userId,
        version
      );
      
      res.status(200).json({
        success: true,
        data: { hasAcknowledged },
      });
    } catch (error) {
      next(error);
    }
  };

  getPolicyDistributionStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { policyId } = req.params;
      const stats = await this.distributionService.getPolicyDistributionStats(policyId);
      
      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      next(error);
    }
  };

  getPendingAcknowledgments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const pendingPolicies = await this.distributionService.getPendingAcknowledgments(userId);
      
      res.status(200).json({
        success: true,
        data: pendingPolicies,
      });
    } catch (error) {
      next(error);
    }
  };

  revokeAcknowledgment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { acknowledgmentId } = req.params;
      const result = await this.distributionService.revokeAcknowledgment(acknowledgmentId);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Acknowledgment not found',
        });
        return;
      }
      
      res.status(200).json({
        success: true,
        message: 'Acknowledgment revoked successfully',
      });
    } catch (error) {
      next(error);
    }
  };
}

export default PolicyDistributionController;
