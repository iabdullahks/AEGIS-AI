import { ControlMapping } from '../models';
import {
  ControlMappingAttributes,
  CreateControlMappingDTO,
  ComplianceFramework,
} from '../types/policy';

export class ControlMappingRepository {
  async create(data: CreateControlMappingDTO): Promise<ControlMapping> {
    return await ControlMapping.create(data);
  }

  async findById(id: string): Promise<ControlMapping | null> {
    return await ControlMapping.findByPk(id, {
      include: ['policy', 'framework'],
    });
  }

  async findByPolicyId(policyId: string): Promise<ControlMapping[]> {
    return await ControlMapping.findAll({
      where: { policyId },
      include: ['framework'],
      order: [['createdAt', 'DESC']],
    });
  }

  async findByFrameworkId(frameworkId: string): Promise<ControlMapping[]> {
    return await ControlMapping.findAll({
      where: { frameworkId },
      include: ['policy'],
      order: [['createdAt', 'DESC']],
    });
  }

  async findByPolicyAndFramework(
    policyId: string,
    frameworkId: string
  ): Promise<ControlMapping | null> {
    return await ControlMapping.findOne({
      where: { policyId, frameworkId },
      include: ['policy', 'framework'],
    });
  }

  async update(
    id: string,
    data: Partial<ControlMappingAttributes>
  ): Promise<ControlMapping | null> {
    const mapping = await ControlMapping.findByPk(id);
    if (!mapping) {
      return null;
    }

    await mapping.update(data);
    return mapping;
  }

  async delete(id: string): Promise<boolean> {
    const mapping = await ControlMapping.findByPk(id);
    if (!mapping) {
      return false;
    }

    await mapping.destroy();
    return true;
  }

  async deleteByPolicyId(policyId: string): Promise<number> {
    return await ControlMapping.destroy({
      where: { policyId },
    });
  }

  async deleteByFrameworkId(frameworkId: string): Promise<number> {
    return await ControlMapping.destroy({
      where: { frameworkId },
    });
  }
}

export default ControlMappingRepository;
