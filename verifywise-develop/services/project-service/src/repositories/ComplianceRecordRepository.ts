import { ComplianceRecordModel } from '../models/ComplianceRecord';
import { ComplianceRecord, ComplianceFramework, CEMarkingStatus } from '../types/project';
import { Op } from 'sequelize';

export class ComplianceRecordRepository {
  async create(recordData: Omit<ComplianceRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<ComplianceRecord> {
    const record = await ComplianceRecordModel.create(recordData);
    return record.toJSON() as ComplianceRecord;
  }

  async findById(id: string): Promise<ComplianceRecord | null> {
    const record = await ComplianceRecordModel.findByPk(id);
    return record ? (record.toJSON() as ComplianceRecord) : null;
  }

  async findByProjectId(projectId: string): Promise<ComplianceRecord[]> {
    const records = await ComplianceRecordModel.findAll({
      where: { projectId },
      order: [['createdAt', 'DESC']],
    });
    return records.map(record => record.toJSON() as ComplianceRecord);
  }

  async findByFramework(framework: ComplianceFramework, projectId?: string): Promise<ComplianceRecord[]> {
    const whereClause: any = { framework };
    if (projectId) {
      whereClause.projectId = projectId;
    }

    const records = await ComplianceRecordModel.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
    });
    return records.map(record => record.toJSON() as ComplianceRecord);
  }

  async findByCEMarkingStatus(status: CEMarkingStatus, projectId?: string): Promise<ComplianceRecord[]> {
    const whereClause: any = { ceMarkingStatus: status };
    if (projectId) {
      whereClause.projectId = projectId;
    }

    const records = await ComplianceRecordModel.findAll({
      where: whereClause,
      order: [['ceMarkingDate', 'DESC']],
    });
    return records.map(record => record.toJSON() as ComplianceRecord);
  }

  async findByCEMarkingNumber(ceMarkingNumber: string): Promise<ComplianceRecord | null> {
    const record = await ComplianceRecordModel.findOne({
      where: { ceMarkingNumber },
    });
    return record ? (record.toJSON() as ComplianceRecord) : null;
  }

  async findExpiringSoon(daysAhead: number = 30): Promise<ComplianceRecord[]> {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    const records = await ComplianceRecordModel.findAll({
      where: {
        ceMarkingDate: {
          [Op.between]: [new Date(), futureDate],
        },
        ceMarkingStatus: CEMarkingStatus.APPROVED,
      },
      order: [['ceMarkingDate', 'ASC']],
    });
    return records.map(record => record.toJSON() as ComplianceRecord);
  }

  async update(id: string, updates: Partial<Omit<ComplianceRecord, 'id' | 'createdAt' | 'updatedAt'>>): Promise<ComplianceRecord | null> {
    const [updatedRowsCount] = await ComplianceRecordModel.update(updates, {
      where: { id },
    });

    if (updatedRowsCount === 0) {
      return null;
    }

    const updatedRecord = await ComplianceRecordModel.findByPk(id);
    return updatedRecord ? (updatedRecord.toJSON() as ComplianceRecord) : null;
  }

  async delete(id: string): Promise<boolean> {
    const deletedRowsCount = await ComplianceRecordModel.destroy({
      where: { id },
    });
    return deletedRowsCount > 0;
  }

  async updateCEMarkingStatus(id: string, status: CEMarkingStatus, ceMarkingNumber?: string, ceMarkingDate?: Date): Promise<ComplianceRecord | null> {
    const updates: any = { ceMarkingStatus: status };
    
    if (ceMarkingNumber) {
      updates.ceMarkingNumber = ceMarkingNumber;
    }
    
    if (ceMarkingDate) {
      updates.ceMarkingDate = ceMarkingDate;
    }

    return this.update(id, updates);
  }

  async getCEMarkingStatistics(): Promise<{
    total: number;
    byStatus: Record<CEMarkingStatus, number>;
    byFramework: Record<ComplianceFramework, number>;
    expiringSoon: number;
  }> {
    const allRecords = await ComplianceRecordModel.findAll();
    const records = allRecords.map(record => record.toJSON() as ComplianceRecord);
    
    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(now.getDate() + 30);

    const statistics = {
      total: records.length,
      byStatus: {
        [CEMarkingStatus.NOT_STARTED]: 0,
        [CEMarkingStatus.IN_PROGRESS]: 0,
        [CEMarkingStatus.SUBMITTED]: 0,
        [CEMarkingStatus.APPROVED]: 0,
        [CEMarkingStatus.REJECTED]: 0,
      },
      byFramework: {
        [ComplianceFramework.EU_AI_ACT]: 0,
        [ComplianceFramework.ISO_42001]: 0,
        [ComplianceFramework.NIST_AI_RMF]: 0,
        [ComplianceFramework.ISO_27001]: 0,
      },
      expiringSoon: 0,
    };

    records.forEach(record => {
      if (record.ceMarkingStatus) {
        statistics.byStatus[record.ceMarkingStatus]++;
      }
      
      statistics.byFramework[record.framework]++;
      
      if (record.ceMarkingDate && 
          record.ceMarkingDate >= now && 
          record.ceMarkingDate <= thirtyDaysFromNow &&
          record.ceMarkingStatus === CEMarkingStatus.APPROVED) {
        statistics.expiringSoon++;
      }
    });

    return statistics;
  }
}