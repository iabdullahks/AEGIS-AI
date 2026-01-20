import PolicyRepository from '../repositories/PolicyRepository';
import PolicyAcknowledgmentRepository from '../repositories/PolicyAcknowledgmentRepository';
import { PolicyAcknowledgment, PolicyStatus } from '../types/policy';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export interface AcknowledgePolicyDTO {
  policyId: string;
  userId: string;
  version: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface PolicyDistributionStats {
  policyId: string;
  policyTitle: string;
  version: string;
  status: PolicyStatus;
  publishedAt?: Date;
  totalAcknowledgments: number;
  acknowledgmentRate?: number;
}

export class PolicyDistributionService {
  private policyRepository: PolicyRepository;
  private acknowledgmentRepository: PolicyAcknowledgmentRepository;

  constructor() {
    this.policyRepository = new PolicyRepository();
    this.acknowledgmentRepository = new PolicyAcknowledgmentRepository();
  }

  async acknowledgePolicy(data: AcknowledgePolicyDTO): Promise<PolicyAcknowledgment> {
    try {
      logger.info('User acknowledging policy', {
        policyId: data.policyId,
        userId: data.userId,
        version: data.version,
      });

      // Check if policy exists
      const policy = await this.policyRepository.findById(data.policyId);
      if (!policy) {
        throw new Error('Policy not found');
      }

      // Check if policy is published
      if (policy.status !== PolicyStatus.PUBLISHED) {
        throw new Error('Only published policies can be acknowledged');
      }

      // Check if user has already acknowledged this version
      const existing = await this.acknowledgmentRepository.findByPolicyUserAndVersion(
        data.policyId,
        data.userId,
        data.version
      );

      if (existing) {
        logger.info('User has already acknowledged this policy version', {
          policyId: data.policyId,
          userId: data.userId,
          version: data.version,
        });
        return existing;
      }

      // Create acknowledgment
      const acknowledgment = await this.acknowledgmentRepository.create({
        policyId: data.policyId,
        userId: data.userId,
        version: data.version,
        acknowledgedAt: new Date(),
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      });

      // Publish policy.acknowledged event
      await eventPublisher.publish('policy.acknowledged', {
        acknowledgmentId: acknowledgment.id,
        policyId: acknowledgment.policyId,
        policyTitle: policy.title,
        userId: acknowledgment.userId,
        version: acknowledgment.version,
        acknowledgedAt: acknowledgment.acknowledgedAt,
      }, {
        userId: data.userId,
      });

      logger.info('Policy acknowledged successfully', {
        acknowledgmentId: acknowledgment.id,
        policyId: data.policyId,
        userId: data.userId,
      });

      return acknowledgment;
    } catch (error) {
      logger.error('Error acknowledging policy', { error });
      throw error;
    }
  }

  async getPolicyAcknowledgments(policyId: string): Promise<PolicyAcknowledgment[]> {
    try {
      return await this.acknowledgmentRepository.findByPolicyId(policyId);
    } catch (error) {
      logger.error('Error fetching policy acknowledgments', { policyId, error });
      throw error;
    }
  }

  async getUserAcknowledgments(userId: string): Promise<PolicyAcknowledgment[]> {
    try {
      return await this.acknowledgmentRepository.findByUserId(userId);
    } catch (error) {
      logger.error('Error fetching user acknowledgments', { userId, error });
      throw error;
    }
  }

  async hasUserAcknowledged(policyId: string, userId: string, version: string): Promise<boolean> {
    try {
      return await this.acknowledgmentRepository.hasUserAcknowledged(policyId, userId, version);
    } catch (error) {
      logger.error('Error checking user acknowledgment', { policyId, userId, version, error });
      throw error;
    }
  }

  async getPolicyDistributionStats(policyId: string): Promise<PolicyDistributionStats> {
    try {
      const policy = await this.policyRepository.findById(policyId);
      if (!policy) {
        throw new Error('Policy not found');
      }

      const totalAcknowledgments = await this.acknowledgmentRepository.countByPolicyIdAndVersion(
        policyId,
        policy.version
      );

      return {
        policyId: policy.id,
        policyTitle: policy.title,
        version: policy.version,
        status: policy.status,
        publishedAt: policy.status === PolicyStatus.PUBLISHED ? policy.updatedAt : undefined,
        totalAcknowledgments,
      };
    } catch (error) {
      logger.error('Error fetching policy distribution stats', { policyId, error });
      throw error;
    }
  }

  async getPendingAcknowledgments(userId: string): Promise<any[]> {
    try {
      // Get all published policies
      const publishedPolicies = await this.policyRepository.findByStatus(PolicyStatus.PUBLISHED);

      // Get user's acknowledgments
      const userAcknowledgments = await this.acknowledgmentRepository.findByUserId(userId);

      // Create a map of acknowledged policies by version
      const acknowledgedMap = new Map<string, string>();
      userAcknowledgments.forEach((ack) => {
        acknowledgedMap.set(`${ack.policyId}-${ack.version}`, ack.version);
      });

      // Filter policies that haven't been acknowledged by the user
      const pendingPolicies = publishedPolicies.filter((policy) => {
        const key = `${policy.id}-${policy.version}`;
        return !acknowledgedMap.has(key);
      });

      return pendingPolicies.map((policy) => ({
        id: policy.id,
        title: policy.title,
        description: policy.description,
        version: policy.version,
        category: policy.category,
        effectiveDate: policy.effectiveDate,
        publishedAt: policy.updatedAt,
      }));
    } catch (error) {
      logger.error('Error fetching pending acknowledgments', { userId, error });
      throw error;
    }
  }

  async revokeAcknowledgment(acknowledgmentId: string): Promise<boolean> {
    try {
      logger.info('Revoking policy acknowledgment', { acknowledgmentId });
      const result = await this.acknowledgmentRepository.delete(acknowledgmentId);
      
      if (result) {
        logger.info('Policy acknowledgment revoked successfully', { acknowledgmentId });
      }
      
      return result;
    } catch (error) {
      logger.error('Error revoking acknowledgment', { acknowledgmentId, error });
      throw error;
    }
  }
}

export default PolicyDistributionService;
