import { PolicyAcknowledgment } from '../models';
import { PolicyAcknowledgmentAttributes } from '../types/policy';

export class PolicyAcknowledgmentRepository {
  async create(data: Omit<PolicyAcknowledgmentAttributes, 'id' | 'createdAt'>): Promise<PolicyAcknowledgment> {
    return await PolicyAcknowledgment.create(data);
  }

  async findById(id: string): Promise<PolicyAcknowledgment | null> {
    return await PolicyAcknowledgment.findByPk(id);
  }

  async findByPolicyId(policyId: string): Promise<PolicyAcknowledgment[]> {
    return await PolicyAcknowledgment.findAll({
      where: { policyId },
      order: [['acknowledgedAt', 'DESC']],
    });
  }

  async findByUserId(userId: string): Promise<PolicyAcknowledgment[]> {
    return await PolicyAcknowledgment.findAll({
      where: { userId },
      order: [['acknowledgedAt', 'DESC']],
    });
  }

  async findByPolicyAndUser(policyId: string, userId: string): Promise<PolicyAcknowledgment | null> {
    return await PolicyAcknowledgment.findOne({
      where: { policyId, userId },
      order: [['acknowledgedAt', 'DESC']],
    });
  }

  async findByPolicyUserAndVersion(
    policyId: string,
    userId: string,
    version: string
  ): Promise<PolicyAcknowledgment | null> {
    return await PolicyAcknowledgment.findOne({
      where: { policyId, userId, version },
    });
  }

  async countByPolicyId(policyId: string): Promise<number> {
    return await PolicyAcknowledgment.count({
      where: { policyId },
    });
  }

  async countByPolicyIdAndVersion(policyId: string, version: string): Promise<number> {
    return await PolicyAcknowledgment.count({
      where: { policyId, version },
    });
  }

  async hasUserAcknowledged(policyId: string, userId: string, version: string): Promise<boolean> {
    const acknowledgment = await this.findByPolicyUserAndVersion(policyId, userId, version);
    return acknowledgment !== null;
  }

  async delete(id: string): Promise<boolean> {
    const acknowledgment = await PolicyAcknowledgment.findByPk(id);
    if (!acknowledgment) {
      return false;
    }

    await acknowledgment.destroy();
    return true;
  }

  async deleteByPolicyId(policyId: string): Promise<number> {
    return await PolicyAcknowledgment.destroy({
      where: { policyId },
    });
  }
}

export default PolicyAcknowledgmentRepository;
