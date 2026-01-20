import PolicyRepository from '../repositories/PolicyRepository';
import {
  Policy,
  CreatePolicyDTO,
  UpdatePolicyDTO,
  PolicyFilter,
  PaginationParams,
  PaginatedResponse,
  PolicyStatus,
  PolicyVersion,
} from '../types/policy';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';

export class PolicyService {
  private policyRepository: PolicyRepository;

  constructor() {
    this.policyRepository = new PolicyRepository();
  }

  async createPolicy(data: CreatePolicyDTO): Promise<Policy> {
    try {
      logger.info('Creating new policy', { title: data.title });
      const policy = await this.policyRepository.create(data);
      
      // Create initial version
      await this.policyRepository.createVersion(
        policy.id,
        policy.content,
        'Initial version',
        data.ownerId
      );

      // Publish policy.created event
      await eventPublisher.publish('policy.created', {
        policyId: policy.id,
        title: policy.title,
        description: policy.description,
        category: policy.category,
        status: policy.status,
        ownerId: policy.ownerId,
        version: policy.version,
        createdAt: policy.createdAt,
      }, {
        userId: data.ownerId,
      });

      logger.info('Policy created successfully', { policyId: policy.id });
      return policy;
    } catch (error) {
      logger.error('Error creating policy', { error });
      throw error;
    }
  }

  async getPolicyById(id: string): Promise<Policy | null> {
    try {
      return await this.policyRepository.findById(id);
    } catch (error) {
      logger.error('Error fetching policy', { policyId: id, error });
      throw error;
    }
  }

  async getPolicies(
    filter: PolicyFilter,
    pagination: PaginationParams
  ): Promise<PaginatedResponse<Policy>> {
    try {
      return await this.policyRepository.findAll(filter, pagination);
    } catch (error) {
      logger.error('Error fetching policies', { error });
      throw error;
    }
  }

  async updatePolicy(id: string, data: UpdatePolicyDTO, userId: string): Promise<Policy | null> {
    try {
      logger.info('Updating policy', { policyId: id });
      
      const policy = await this.policyRepository.findById(id);
      if (!policy) {
        return null;
      }

      // If content is being updated, create a new version
      if (data.content && data.content !== policy.content) {
        await this.policyRepository.createVersion(
          id,
          data.content,
          'Content updated',
          userId
        );
      }

      const updatedPolicy = await this.policyRepository.update(id, data);
      
      // Publish policy.updated event
      if (updatedPolicy) {
        await eventPublisher.publish('policy.updated', {
          policyId: updatedPolicy.id,
          title: updatedPolicy.title,
          description: updatedPolicy.description,
          category: updatedPolicy.category,
          status: updatedPolicy.status,
          version: updatedPolicy.version,
          updatedAt: updatedPolicy.updatedAt,
          changes: data,
        }, {
          userId,
        });
      }
      
      logger.info('Policy updated successfully', { policyId: id });
      
      return updatedPolicy;
    } catch (error) {
      logger.error('Error updating policy', { policyId: id, error });
      throw error;
    }
  }

  async deletePolicy(id: string): Promise<boolean> {
    try {
      logger.info('Deleting policy', { policyId: id });
      const result = await this.policyRepository.delete(id);
      
      if (result) {
        logger.info('Policy deleted successfully', { policyId: id });
      }
      
      return result;
    } catch (error) {
      logger.error('Error deleting policy', { policyId: id, error });
      throw error;
    }
  }

  async approvePolicy(id: string, approvedBy: string): Promise<Policy | null> {
    try {
      logger.info('Approving policy', { policyId: id, approvedBy });
      
      const policy = await this.policyRepository.findById(id);
      if (!policy) {
        return null;
      }

      if (policy.status !== PolicyStatus.PENDING_APPROVAL) {
        throw new Error('Policy must be in pending approval status');
      }

      const approvedPolicy = await this.policyRepository.approve(id, approvedBy);
      
      // Publish policy.approved event
      if (approvedPolicy) {
        await eventPublisher.publish('policy.approved', {
          policyId: approvedPolicy.id,
          title: approvedPolicy.title,
          category: approvedPolicy.category,
          version: approvedPolicy.version,
          approvedBy: approvedPolicy.approvedBy,
          approvedAt: approvedPolicy.approvedAt,
          ownerId: approvedPolicy.ownerId,
        }, {
          userId: approvedBy,
        });
      }
      
      logger.info('Policy approved successfully', { policyId: id });
      
      return approvedPolicy;
    } catch (error) {
      logger.error('Error approving policy', { policyId: id, error });
      throw error;
    }
  }

  async rejectPolicy(id: string): Promise<Policy | null> {
    try {
      logger.info('Rejecting policy', { policyId: id });
      
      const policy = await this.policyRepository.findById(id);
      if (!policy) {
        return null;
      }

      if (policy.status !== PolicyStatus.PENDING_APPROVAL) {
        throw new Error('Policy must be in pending approval status');
      }

      const rejectedPolicy = await this.policyRepository.updateStatus(id, PolicyStatus.REJECTED);
      logger.info('Policy rejected successfully', { policyId: id });
      
      return rejectedPolicy;
    } catch (error) {
      logger.error('Error rejecting policy', { policyId: id, error });
      throw error;
    }
  }

  async publishPolicy(id: string): Promise<Policy | null> {
    try {
      logger.info('Publishing policy', { policyId: id });
      const publishedPolicy = await this.policyRepository.publish(id);
      
      // Publish policy.published event
      if (publishedPolicy) {
        await eventPublisher.publish('policy.published', {
          policyId: publishedPolicy.id,
          title: publishedPolicy.title,
          description: publishedPolicy.description,
          category: publishedPolicy.category,
          version: publishedPolicy.version,
          effectiveDate: publishedPolicy.effectiveDate,
          expiryDate: publishedPolicy.expiryDate,
          ownerId: publishedPolicy.ownerId,
          content: publishedPolicy.content,
        });
      }
      
      logger.info('Policy published successfully', { policyId: id });
      
      return publishedPolicy;
    } catch (error) {
      logger.error('Error publishing policy', { policyId: id, error });
      throw error;
    }
  }

  async archivePolicy(id: string): Promise<Policy | null> {
    try {
      logger.info('Archiving policy', { policyId: id });
      const archivedPolicy = await this.policyRepository.archive(id);
      
      // Publish policy.archived event
      if (archivedPolicy) {
        await eventPublisher.publish('policy.archived', {
          policyId: archivedPolicy.id,
          title: archivedPolicy.title,
          category: archivedPolicy.category,
          version: archivedPolicy.version,
          ownerId: archivedPolicy.ownerId,
          archivedAt: archivedPolicy.updatedAt,
        });
      }
      
      logger.info('Policy archived successfully', { policyId: id });
      
      return archivedPolicy;
    } catch (error) {
      logger.error('Error archiving policy', { policyId: id, error });
      throw error;
    }
  }

  async submitForApproval(id: string): Promise<Policy | null> {
    try {
      logger.info('Submitting policy for approval', { policyId: id });
      
      const policy = await this.policyRepository.findById(id);
      if (!policy) {
        return null;
      }

      if (policy.status !== PolicyStatus.DRAFT) {
        throw new Error('Only draft policies can be submitted for approval');
      }

      const updatedPolicy = await this.policyRepository.updateStatus(
        id,
        PolicyStatus.PENDING_APPROVAL
      );
      
      logger.info('Policy submitted for approval successfully', { policyId: id });
      return updatedPolicy;
    } catch (error) {
      logger.error('Error submitting policy for approval', { policyId: id, error });
      throw error;
    }
  }

  async getPolicyVersions(policyId: string): Promise<PolicyVersion[]> {
    try {
      return await this.policyRepository.getVersions(policyId);
    } catch (error) {
      logger.error('Error fetching policy versions', { policyId, error });
      throw error;
    }
  }

  async getPolicyVersion(policyId: string, version: string): Promise<PolicyVersion | null> {
    try {
      return await this.policyRepository.getVersion(policyId, version);
    } catch (error) {
      logger.error('Error fetching policy version', { policyId, version, error });
      throw error;
    }
  }

  async getPoliciesByOwner(ownerId: string): Promise<Policy[]> {
    try {
      return await this.policyRepository.findByOwnerId(ownerId);
    } catch (error) {
      logger.error('Error fetching policies by owner', { ownerId, error });
      throw error;
    }
  }

  async getPoliciesByStatus(status: PolicyStatus): Promise<Policy[]> {
    try {
      return await this.policyRepository.findByStatus(status);
    } catch (error) {
      logger.error('Error fetching policies by status', { status, error });
      throw error;
    }
  }
}

export default PolicyService;
